import type Razorpay from 'razorpay';
import {
  validatePaymentVerification,
  validateWebhookSignature,
} from 'razorpay/dist/utils/razorpay-utils';

import type { IStartPaymentDTO } from '../../dtos/payment.dto';
import { BadRequestError } from '../../errors/bad-request.error';
import { ConflictError } from '../../errors/conflict.error';
import type { IPaymentGateway } from '../../interfaces/service/payment/IPaymentGateway';
import type { IPaymentWebhookGateway } from '../../interfaces/service/payment/IPaymentWebhookGateway';
import type { IVerifiedGatewayPayment } from '../../types/payment.types';
import {
  razorpayCapturedPaymentSchema,
  razorpayWebhookEventSchema,
} from '../../validators/payment-webhook.validator';

export class RazorpayPaymentGateway
  implements IPaymentGateway, IPaymentWebhookGateway
{
  readonly provider = 'razorpay' as const;

  private _configuration?: {
    client: Razorpay;
    keyId: string;
    keySecret: string;
  };

  constructor(
    private readonly _createClient: () => {
      client: Razorpay;
      keyId: string;
      keySecret: string;
    },
    private readonly _getWebhookSecret: () => string,
  ) {}

  async createOrder(input: {
    amountInPaise: number;
    currency: 'INR';
    receipt: string;
  }): Promise<{ gatewayOrderId: string }> {
    const configuration = (this._configuration ??= this._createClient());
    const order = await configuration.client.orders.create({
      amount: input.amountInPaise,
      currency: input.currency,
      receipt: input.receipt,
    });

    return { gatewayOrderId: order.id };
  }

  async findOrderByReceipt(receipt: string): Promise<{
    gatewayOrderId: string;
    amountInPaise: number;
    currency: string;
  } | null> {
    const configuration = (this._configuration ??= this._createClient());
    const result = await configuration.client.orders.all({ receipt, count: 2 });
    const matches = result.items.filter((order) => order.receipt === receipt);

    if (matches.length > 1) {
      throw new ConflictError('Multiple payment orders match this purchase.');
    }

    const order = matches[0];
    if (!order) return null;

    const amountInPaise = Number(order.amount);
    if (!Number.isSafeInteger(amountInPaise) || amountInPaise < 0) {
      throw new Error('Payment provider returned an invalid order amount.');
    }

    return {
      gatewayOrderId: order.id,
      amountInPaise,
      currency: order.currency,
    };
  }

  async getCheckoutDetails(input: {
    gatewayOrderId: string;
    amountInPaise: number;
    currency: 'INR';
  }): Promise<IStartPaymentDTO> {
    const configuration = (this._configuration ??= this._createClient());

    return {
      provider: this.provider,
      amountInPaise: input.amountInPaise,
      currency: input.currency,
      checkout: {
        gatewayOrderId: input.gatewayOrderId,
        keyId: configuration.keyId,
      },
    };
  }

  async verifyPayment(input: {
    gatewayOrderId: string;
    paymentId: string;
    signature: string;
  }): Promise<IVerifiedGatewayPayment> {
    const configuration = (this._configuration ??= this._createClient());

    const valid = validatePaymentVerification(
      {
        order_id: input.gatewayOrderId,
        payment_id: input.paymentId,
      },
      input.signature,
      configuration.keySecret,
    );

    if (!valid) {
      throw new BadRequestError('Payment verification failed.');
    }

    return this.fetchPayment(input.paymentId);
  }

  async verifyWebhook(
    rawBody: Buffer,
    signature: string,
  ): Promise<IVerifiedGatewayPayment | null> {
    const body = rawBody.toString('utf8');

    const valid = validateWebhookSignature(
      body,
      signature,
      this._getWebhookSecret(),
    );

    if (!valid) {
      throw new BadRequestError('Invalid webhook signature.');
    }

    let data: unknown;
    try {
      data = JSON.parse(body);
    } catch {
      throw new BadRequestError('Invalid webhook payload.');
    }

    const event = razorpayWebhookEventSchema.safeParse(data);
    if (!event.success) {
      throw new BadRequestError('Invalid webhook event.');
    }

    if (event.data.event !== 'payment.captured') {
      return null;
    }

    const captured = razorpayCapturedPaymentSchema.safeParse(data);
    if (!captured.success) {
      throw new BadRequestError('Invalid captured payment event.');
    }

    const { id, order_id } = captured.data.payload.payment.entity;
    const payment = await this.fetchPayment(id);

    if (payment.paymentId !== id || payment.gatewayOrderId !== order_id) {
      throw new BadRequestError('Invalid webhook payment reference.');
    }

    return payment;
  }

  private async fetchPayment(paymentId: string): Promise<IVerifiedGatewayPayment> {
    const configuration = (this._configuration ??= this._createClient());
    const payment = await configuration.client.payments.fetch(paymentId);
    const amountInPaise = Number(payment.amount);
    const amountRefundedInPaise = payment.amount_refunded ?? 0;

    if (
      !Number.isSafeInteger(amountInPaise) ||
      amountInPaise < 0 ||
      !Number.isSafeInteger(amountRefundedInPaise) ||
      amountRefundedInPaise < 0
    ) {
      throw new Error('Payment provider returned invalid payment amounts.');
    }

    return {
      paymentId: payment.id,
      gatewayOrderId: payment.order_id,
      amountInPaise,
      currency: payment.currency,
      captured: payment.captured && payment.status === 'captured',
      amountRefundedInPaise,
    };
  }
}
