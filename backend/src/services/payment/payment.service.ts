import mongoose, {
  Types,
  type ClientSession,
  type HydratedDocument,
} from 'mongoose';

import type {
  ICompletePurchaseDTO,
  IStartPaymentDTO,
} from '../../dtos/payment.dto';
import { BadRequestError } from '../../errors/bad-request.error';
import { ConflictError } from '../../errors/conflict.error';
import { NotFoundError } from '../../errors/not-found.error';
import type { IBookAccessRepository } from '../../interfaces/repository/IBookAccessRepository';
import type { ICartRepository } from '../../interfaces/repository/ICartRepository';
import type { IOrderRepository } from '../../interfaces/repository/IOrderRepository';
import type { IPaymentGateway } from '../../interfaces/service/payment/IPaymentGateway';
import type { IPaymentService } from '../../interfaces/service/payment/IPaymentService';
import type { IPaymentWebhookGateway } from '../../interfaces/service/payment/IPaymentWebhookGateway';
import type { IOrder } from '../../models/order/order.model';
import { OrderStatus } from '../../types/order.types';
import type { IVerifiedGatewayPayment } from '../../types/payment.types';
import type { VerifyPaymentInput } from '../../validators/payment.validator';

export class PaymentService implements IPaymentService {
  constructor(
    private readonly _orderRepository: IOrderRepository,
    private readonly _gateways: ReadonlyMap<string, IPaymentGateway>,
    private readonly _defaultProvider: string,
    private readonly _bookAccessRepository: IBookAccessRepository,
    private readonly _cartRepository: ICartRepository,
    private readonly _webhookGateways: ReadonlyMap<string, IPaymentWebhookGateway>,
  ) {}

  async startPayment(userId: string, orderId: string): Promise<IStartPaymentDTO> {
    const buyerId = new Types.ObjectId(userId);
    const ascendOrderId = new Types.ObjectId(orderId);
    const order = await this._orderRepository.findByIdAndUserId(
      ascendOrderId,
      buyerId,
    );

    if (!order) {
      throw new NotFoundError('Order not found.');
    }

    if (order.status !== OrderStatus.PENDING) {
      throw new BadRequestError('Only pending orders can be paid.');
    }

    if (order.totalInPaise === 0) {
      throw new BadRequestError('This order is free. Claim it to access your books.');
    }

    const provider = order.paymentProvider ?? this._defaultProvider;
    const gateway = this._gateways.get(provider);

    if (!gateway) {
      throw new ConflictError('The payment provider for this order is unavailable.');
    }

    if (order.gatewayOrderId) {
      return gateway.getCheckoutDetails({
        gatewayOrderId: order.gatewayOrderId,
        amountInPaise: order.totalInPaise,
        currency: order.currency,
      });
    }

    const existing = await gateway.findOrderByReceipt(order._id.toString());

    const started = await this._orderRepository.tryStartPayment(
      ascendOrderId,
      buyerId,
      gateway.provider,
    );

    if (!started) {
      return this.getExistingPaymentOrThrow(ascendOrderId, buyerId);
    }

    if (
      existing &&
      (existing.amountInPaise !== order.totalInPaise ||
        existing.currency !== order.currency)
    ) {
      throw new ConflictError('The payment order does not match this purchase.');
    }

    let gatewayOrderId: string;
    if (existing) {
      gatewayOrderId = existing.gatewayOrderId;
    } else {
      try {
        const created = await gateway.createOrder({
          amountInPaise: order.totalInPaise,
          currency: order.currency,
          receipt: order._id.toString(),
        });
        gatewayOrderId = created.gatewayOrderId;
      } catch {
        return this.getExistingPaymentOrThrow(ascendOrderId, buyerId);
      }
    }

    const saved = await this._orderRepository.saveGatewayOrderId(
      ascendOrderId,
      buyerId,
      gateway.provider,
      gatewayOrderId,
    );

    if (!saved) {
      return this.getExistingPaymentOrThrow(ascendOrderId, buyerId);
    }

    return gateway.getCheckoutDetails({
      gatewayOrderId,
      amountInPaise: order.totalInPaise,
      currency: order.currency,
    });
  }

  async verifyPayment(
    userId: string,
    orderId: string,
    input: VerifyPaymentInput,
  ): Promise<ICompletePurchaseDTO> {
    const buyerId = new Types.ObjectId(userId);
    const ascendOrderId = new Types.ObjectId(orderId);
    const order = await this._orderRepository.findByIdAndUserId(
      ascendOrderId,
      buyerId,
    );

    if (!order) {
      throw new NotFoundError('Order not found.');
    }

    if (order.paymentProvider !== input.provider || !order.gatewayOrderId) {
      throw new BadRequestError('Invalid payment reference.');
    }

    const gateway = this._gateways.get(order.paymentProvider);
    if (!gateway) {
      throw new ConflictError('Payment provider is unavailable.');
    }

    const payment = await gateway.verifyPayment({
      gatewayOrderId: order.gatewayOrderId,
      paymentId: input.payment.paymentId,
      signature: input.payment.signature,
    });

    if (payment.paymentId !== input.payment.paymentId) {
      throw new BadRequestError('Payment does not match this purchase.');
    }

    return this.completeVerifiedPurchase(order, input.provider, payment);
  }

  async handleWebhook(
    provider: string,
    rawBody: Buffer,
    signature: string,
  ): Promise<void> {
    const gateway = this._webhookGateways.get(provider);
    if (!gateway) {
      throw new BadRequestError('Unsupported webhook provider.');
    }

    const payment = await gateway.verifyWebhook(rawBody, signature);
    if (!payment) return;

    const order = await this._orderRepository.findByGatewayOrderId(
      gateway.provider,
      payment.gatewayOrderId,
    );
    if (!order) {
      throw new NotFoundError('Order not found.');
    }

    await this.completeVerifiedPurchase(order, gateway.provider, payment);
  }

  private async completeVerifiedPurchase(
    order: HydratedDocument<IOrder>,
    provider: string,
    payment: IVerifiedGatewayPayment,
  ): Promise<ICompletePurchaseDTO> {
    const { _id: ascendOrderId, userId: buyerId } = order;
    const orderId = ascendOrderId.toString();

    if (
      order.paymentProvider !== provider ||
      payment.gatewayOrderId !== order.gatewayOrderId ||
      payment.amountInPaise !== order.totalInPaise ||
      payment.currency !== order.currency ||
      !payment.captured ||
      payment.amountRefundedInPaise !== 0
    ) {
      throw new BadRequestError('Payment does not match this purchase.');
    }

    if (order.status === OrderStatus.COMPLETED) {
      if (order.gatewayPaymentId !== payment.paymentId) {
        throw new ConflictError('Order was completed with a different payment.');
      }

      return { orderId, status: OrderStatus.COMPLETED };
    }

    const completed = await this.fulfillPurchase(
      ascendOrderId,
      buyerId,
      order.items.map((item) => item.bookId),
      (session) =>
        this._orderRepository.completePaidOrder(
          ascendOrderId,
          buyerId,
          provider,
          payment.gatewayOrderId,
          payment.paymentId,
          session,
        ),
    );

    if (!completed) {
      const updated = await this._orderRepository.findByIdAndUserId(
        ascendOrderId,
        buyerId,
      );

      if (
        !updated ||
        updated.status !== OrderStatus.COMPLETED ||
        updated.paymentProvider !== provider ||
        updated.gatewayOrderId !== payment.gatewayOrderId ||
        updated.gatewayPaymentId !== payment.paymentId
      ) {
        throw new ConflictError('Order completion has already changed.');
      }
    }

    return { orderId, status: OrderStatus.COMPLETED };
  }

  async claimFreeOrder(
    userId: string,
    orderId: string,
  ): Promise<ICompletePurchaseDTO> {
    const buyerId = new Types.ObjectId(userId);
    const ascendOrderId = new Types.ObjectId(orderId);
    const order = await this._orderRepository.findByIdAndUserId(
      ascendOrderId,
      buyerId,
    );

    if (!order) {
      throw new NotFoundError('Order not found.');
    }

    if (order.totalInPaise !== 0) {
      throw new BadRequestError('This order requires payment.');
    }

    if (order.status === OrderStatus.COMPLETED) {
      return { orderId, status: OrderStatus.COMPLETED };
    }

    const completed = await this.fulfillPurchase(
      ascendOrderId,
      buyerId,
      order.items.map((item) => item.bookId),
      (session) =>
        this._orderRepository.completeFreeOrder(ascendOrderId, buyerId, session),
    );

    if (!completed) {
      const updated = await this._orderRepository.findByIdAndUserId(
        ascendOrderId,
        buyerId,
      );

      if (updated?.status !== OrderStatus.COMPLETED) {
        throw new ConflictError('Order completion has already changed.');
      }
    }

    return { orderId, status: OrderStatus.COMPLETED };
  }

  private async fulfillPurchase(
    orderId: Types.ObjectId,
    userId: Types.ObjectId,
    bookIds: readonly Types.ObjectId[],
    completeOrder: (session: ClientSession) => Promise<boolean>,
  ): Promise<boolean> {
    const session = await mongoose.startSession();

    try {
      return await session.withTransaction(async () => {
        const completed = await completeOrder(session);

        if (!completed) return false;

        await this._bookAccessRepository.grantAccess(
          userId,
          bookIds,
          orderId,
          session,
        );

        await this._cartRepository.removePurchasedBooks(
          userId,
          bookIds,
          session,
        );

        return true;
      });
    } finally {
      await session.endSession();
    }
  }

  private async getExistingPaymentOrThrow(
    orderId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<IStartPaymentDTO> {
    const order = await this._orderRepository.findByIdAndUserId(orderId, userId);

    if (!order) {
      throw new NotFoundError('Order not found.');
    }

    if (order.status !== OrderStatus.PENDING) {
      throw new ConflictError('This order is no longer pending.');
    }

    if (!order.paymentProvider) {
      throw new ConflictError(
        'Payment setup is in progress. Please try again shortly.',
      );
    }

    const gateway = this._gateways.get(order.paymentProvider);

    if (!gateway) {
      throw new ConflictError('The payment provider for this order is unavailable.');
    }

    if (!order.gatewayOrderId) {
      const recovered = await gateway.findOrderByReceipt(order._id.toString());

      if (!recovered) {
        throw new ConflictError(
          'Payment setup could not be confirmed. Please try again shortly.',
        );
      }

      if (
        recovered.amountInPaise !== order.totalInPaise ||
        recovered.currency !== order.currency
      ) {
        throw new ConflictError('The payment order does not match this purchase.');
      }

      await this._orderRepository.saveGatewayOrderId(
        orderId,
        userId,
        gateway.provider,
        recovered.gatewayOrderId,
      );

      const updated = await this._orderRepository.findByIdAndUserId(orderId, userId);
      if (
        !updated ||
        updated.status !== OrderStatus.PENDING ||
        updated.paymentProvider !== gateway.provider ||
        updated.gatewayOrderId !== recovered.gatewayOrderId
      ) {
        throw new ConflictError('Payment setup changed. Please reload this order.');
      }

      return gateway.getCheckoutDetails({
        gatewayOrderId: updated.gatewayOrderId,
        amountInPaise: updated.totalInPaise,
        currency: updated.currency,
      });
    }

    return gateway.getCheckoutDetails({
      gatewayOrderId: order.gatewayOrderId,
      amountInPaise: order.totalInPaise,
      currency: order.currency,
    });
  }
}
