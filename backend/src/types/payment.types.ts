export interface IVerifiedGatewayPayment {
  paymentId: string;
  gatewayOrderId: string;
  amountInPaise: number;
  currency: string;
  captured: boolean;
  amountRefundedInPaise: number;
}
