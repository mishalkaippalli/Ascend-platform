import type { ClientSession, HydratedDocument, Types } from 'mongoose';

import type {
  CreateOrderData,
  IOrderRepository,
} from '../../interfaces/repository/IOrderRepository';
import { Order, type IOrder } from '../../models/order/order.model';
import { OrderStatus } from '../../types/order.types';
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

  async findByGatewayOrderId(
    paymentProvider: string,
    gatewayOrderId: string,
  ): Promise<HydratedDocument<IOrder> | null> {
    return this._model.findOne({ paymentProvider, gatewayOrderId }).exec();
  }

  async tryStartPayment(
    orderId: Types.ObjectId,
    userId: Types.ObjectId,
    paymentProvider: string,
  ): Promise<boolean> {
    const result = await this._model.updateOne(
      {
        _id: orderId,
        userId,
        status: OrderStatus.PENDING,
        totalInPaise: { $gt: 0 },
        paymentInitiatedAt: { $exists: false },
        paymentProvider: { $exists: false },
        gatewayOrderId: { $exists: false },
      },
      {
        $set: { paymentProvider },
        $currentDate: { paymentInitiatedAt: true },
      },
    ).exec();

    return result.modifiedCount === 1;
  }

  async saveGatewayOrderId(
    orderId: Types.ObjectId,
    userId: Types.ObjectId,
    paymentProvider: string,
    gatewayOrderId: string,
  ): Promise<boolean> {
    const result = await this._model.updateOne(
      {
        _id: orderId,
        userId,
        status: OrderStatus.PENDING,
        paymentProvider,
        paymentInitiatedAt: { $exists: true },
        gatewayOrderId: { $exists: false },
      },
      { $set: { gatewayOrderId } },
    ).exec();

    return result.modifiedCount === 1;
  }

  async completePaidOrder(
    orderId: Types.ObjectId,
    userId: Types.ObjectId,
    paymentProvider: string,
    gatewayOrderId: string,
    gatewayPaymentId: string,
    session: ClientSession,
  ): Promise<boolean> {
    const result = await this._model.updateOne(
      {
        _id: orderId,
        userId,
        status: OrderStatus.PENDING,
        paymentProvider,
        gatewayOrderId,
        gatewayPaymentId: { $exists: false },
        totalInPaise: { $gt: 0 },
      },
      {
        $set: {
          status: OrderStatus.COMPLETED,
          gatewayPaymentId,
        },
        $currentDate: { completedAt: true },
      },
      { session },
    ).exec();

    return result.modifiedCount === 1;
  }

  async completeFreeOrder(
    orderId: Types.ObjectId,
    userId: Types.ObjectId,
    session: ClientSession,
  ): Promise<boolean> {
    const result = await this._model.updateOne(
      {
        _id: orderId,
        userId,
        status: OrderStatus.PENDING,
        totalInPaise: 0,
        paymentProvider: { $exists: false },
        gatewayOrderId: { $exists: false },
        gatewayPaymentId: { $exists: false },
        paymentInitiatedAt: { $exists: false },
      },
      {
        $set: { status: OrderStatus.COMPLETED },
        $currentDate: { completedAt: true },
      },
      { session },
    ).exec();

    return result.modifiedCount === 1;
  }
}
