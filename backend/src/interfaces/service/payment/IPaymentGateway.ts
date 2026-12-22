import type { IStartPaymentDTO } from '../../../dtos/payment.dto';
import type { IVerifiedGatewayPayment } from '../../../types/payment.types';

export interface IPaymentGateway {
  readonly provider: IStartPaymentDTO['provider'];

  createOrder(input: {
    amountInPaise: number;
    currency: 'INR';
    receipt: string;
  }): Promise<{ gatewayOrderId: string }>;

  findOrderByReceipt(receipt: string): Promise<{
    gatewayOrderId: string;
    amountInPaise: number;
    currency: string;
  } | null>;

  getCheckoutDetails(input: {
    gatewayOrderId: string;
    amountInPaise: number;
    currency: 'INR';
  }): Promise<IStartPaymentDTO>;

  verifyPayment(input: {
    gatewayOrderId: string;
    paymentId: string;
    signature: string;
  }): Promise<IVerifiedGatewayPayment>;
}
