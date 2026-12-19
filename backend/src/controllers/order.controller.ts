import type { Request, Response } from 'express';

import { HttpStatusCode } from '../constants/http-status-code';
import { AUTH_MESSAGES } from '../constants/messages';
import { BadRequestError } from '../errors/bad-request.error';
import { UnauthorizedError } from '../errors/unauthorized.error';
import type { IOrderService } from '../interfaces/service/order/IOrderService';
import { sendSuccessResponse } from '../utils/api-response.util';
import { orderIdSchema } from '../validators/order.validator';

export class OrderController {
  constructor(private readonly _orderService: IOrderService) {}

  async createPendingOrderFromCart(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const order = await this._orderService.createPendingOrderFromCart(req.user.id);

    sendSuccessResponse(
      res,
      HttpStatusCode.CREATED,
      'Order created successfully.',
      order,
    );
  }

  async getOrder(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const orderId = orderIdSchema.safeParse(req.params.orderId);
    if (!orderId.success) {
      throw new BadRequestError('Invalid order ID.');
    }

    const order = await this._orderService.getOrder(req.user.id, orderId.data);

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Order retrieved successfully.',
      order,
    );
  }
}
