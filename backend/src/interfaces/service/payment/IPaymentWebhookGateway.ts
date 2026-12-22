import type { IVerifiedGatewayPayment } from '../../../types/payment.types';

export interface IPaymentWebhookGateway {
  readonly provider: string;

  verifyWebhook(
    rawBody: Buffer,
    signature: string,
  ): Promise<IVerifiedGatewayPayment | null>;
}
