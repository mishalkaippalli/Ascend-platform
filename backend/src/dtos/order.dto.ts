import type { OrderStatus } from '../types/order.types';

export interface IOrderSummaryDTO {
  orderId: string;
  status: OrderStatus;
  currency: 'INR';
  items: {
    bookId: string;
    title: string;
    unitPriceInPaise: number;
  }[];
  totalInPaise: number;
}

export interface ICheckoutOrderDTO extends IOrderSummaryDTO {
  status: OrderStatus.PENDING;
  excludedItems: {
    bookId: string;
    reason: 'unavailable' | 'already_owned';
  }[];
}
