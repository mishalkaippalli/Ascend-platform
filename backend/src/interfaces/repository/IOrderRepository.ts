import type { HydratedDocument, Types } from 'mongoose';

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
}

