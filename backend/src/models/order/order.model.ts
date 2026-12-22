import { model, Schema, type Types } from 'mongoose';

import { OrderStatus } from '../../types/order.types';

interface IOrderItem {
  bookId: Types.ObjectId;
  publisherId: Types.ObjectId;
  title: string;
  unitPriceInPaise: number;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
    publisherId: { type: Schema.Types.ObjectId, ref: 'Publisher', required: true },
    title: { type: String, required: true },
    unitPriceInPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },
  },
  { _id: false },
);

export interface IOrder {
  userId: Types.ObjectId;
  paymentProvider?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  paymentInitiatedAt?: Date;
  completedAt?: Date;
  items: IOrderItem[];
  currency: 'INR';
  totalInPaise: number;
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    paymentProvider: {
      type: String,
      trim: true,
    },
    gatewayOrderId: {
      type: String,
      trim: true,
    },
    gatewayPaymentId: {
      type: String,
      trim: true,
    },
    paymentInitiatedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
    items: {
      type: [orderItemSchema],
      required: true,
      immutable: true,
      validate: {
        validator: (items: IOrderItem[]) => items.length > 0,
        message: 'An order must contain at least one book.',
      },
    },
    currency: {
      type: String,
      enum: ['INR'],
      default: 'INR',
      required: true,
      immutable: true,
    },
    totalInPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
      immutable: true,
    },
    status: {
      type: String,
      enum: Object.values(OrderStatus),
      default: OrderStatus.PENDING,
      required: true,
    },
  },
  { timestamps: true },
);

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index(
  { paymentProvider: 1, gatewayOrderId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      paymentProvider: { $type: 'string' },
      gatewayOrderId: { $type: 'string' },
    },
  },
);
orderSchema.index(
  { paymentProvider: 1, gatewayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      paymentProvider: { $type: 'string' },
      gatewayPaymentId: { $type: 'string' },
    },
  },
);

export const Order = model<IOrder>('Order', orderSchema);
