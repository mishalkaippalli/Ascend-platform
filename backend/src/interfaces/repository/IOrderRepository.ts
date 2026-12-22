import type { ClientSession, HydratedDocument, Types } from 'mongoose';

import type { IOrder } from '../../models/order/order.model';
import type { IBaseRepository } from './IBaseRepository';

export type CreateOrderData = Pick<IOrder, 'userId' | 'items' | 'totalInPaise'>;

export interface IOrderRepository extends Pick<
  IBaseRepository<IOrder, CreateOrderData, never>,
  'create'
> {
  findByIdAndUserId(
    orderId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<HydratedDocument<IOrder> | null>;

  findByGatewayOrderId(
    paymentProvider: string,
    gatewayOrderId: string,
  ): Promise<HydratedDocument<IOrder> | null>;

  tryStartPayment(
    orderId: Types.ObjectId,
    userId: Types.ObjectId,
    paymentProvider: string,
  ): Promise<boolean>;

  saveGatewayOrderId(
    orderId: Types.ObjectId,
    userId: Types.ObjectId,
    paymentProvider: string,
    gatewayOrderId: string,
  ): Promise<boolean>;

  completePaidOrder(
    orderId: Types.ObjectId,
    userId: Types.ObjectId,
    paymentProvider: string,
    gatewayOrderId: string,
    gatewayPaymentId: string,
    session: ClientSession,
  ): Promise<boolean>;

  completeFreeOrder(
    orderId: Types.ObjectId,
    userId: Types.ObjectId,
    session: ClientSession,
  ): Promise<boolean>;
}

