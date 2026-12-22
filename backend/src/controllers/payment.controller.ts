import type { Request, Response } from 'express';

import { HttpStatusCode } from '../constants/http-status-code';
import { AUTH_MESSAGES } from '../constants/messages';
import { BadRequestError } from '../errors/bad-request.error';
import { UnauthorizedError } from '../errors/unauthorized.error';
import type { IPaymentService } from '../interfaces/service/payment/IPaymentService';
import { sendSuccessResponse } from '../utils/api-response.util';
import { orderIdSchema } from '../validators/order.validator';
import type { VerifyPaymentInput } from '../validators/payment.validator';

export class PaymentController {
  constructor(private readonly _paymentService: IPaymentService) {}

  async startPayment(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const orderId = orderIdSchema.safeParse(req.params.orderId);
    if (!orderId.success) {
      throw new BadRequestError('Invalid order ID.');
    }

    const payment = await this._paymentService.startPayment(
      req.user.id,
      orderId.data,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Payment checkout is ready.',
      payment,
    );
  }

  async verifyPayment(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const orderId = orderIdSchema.safeParse(req.params.orderId);

    if (!orderId.success) {
      throw new BadRequestError('Invalid order ID.');
    }

    const result = await this._paymentService.verifyPayment(
      req.user.id,
      orderId.data,
      req.body as VerifyPaymentInput,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Payment verified and purchase completed successfully.',
      result,
    );
  }

  async claimFreeOrder(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const orderId = orderIdSchema.safeParse(req.params.orderId);
    if (!orderId.success) {
      throw new BadRequestError('Invalid order ID.');
    }

    const result = await this._paymentService.claimFreeOrder(
      req.user.id,
      orderId.data,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Books claimed successfully.',
      result,
    );
  }

  async handleRazorpayWebhook(req: Request, res: Response): Promise<void> {
    const signature = req.get('X-Razorpay-Signature');
    if (!signature || !/^[0-9a-fA-F]{64}$/.test(signature)) {
      throw new BadRequestError('Invalid webhook signature header.');
    }

    const rawBody: unknown = req.body;
    if (!Buffer.isBuffer(rawBody)) {
      throw new BadRequestError('Expected a raw webhook body.');
    }

    await this._paymentService.handleWebhook('razorpay', rawBody, signature);

    sendSuccessResponse(res, HttpStatusCode.OK, 'Webhook received.');
  }
}
