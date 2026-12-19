import type { HydratedDocument, Types } from 'mongoose';

import type {
  CreateOrderData,
  IOrderRepository,
} from '../../interfaces/repository/IOrderRepository';
import { Order, type IOrder } from '../../models/order/order.model';
import { BaseRepository } from '../base.repository';

export class OrderRepository
  extends BaseRepository<IOrder, CreateOrderData, never>
  implements IOrderRepository
{
  constructor() {
    super(Order);
  }

  async findByIdAndUserId(
    orderId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<HydratedDocument<IOrder> | null> {
    return this._model.findOne({ _id: orderId, userId }).exec();
  }
}
