import type { OrderStatus } from '../types/order.types';

interface IPaymentSummaryDTO {
  amountInPaise: number;
  currency: 'INR';
}

interface IRazorpayCheckoutDTO extends IPaymentSummaryDTO {
  provider: 'razorpay';
  checkout: {
    gatewayOrderId: string;
    keyId: string;
  };
}

export type IStartPaymentDTO = IRazorpayCheckoutDTO;

export interface ICompletePurchaseDTO {
  orderId: string;
  status: OrderStatus.COMPLETED;
}
