import type {
  IStartPaymentDTO,
  ICompletePurchaseDTO,
} from '../../../dtos/payment.dto';
import type { VerifyPaymentInput } from '../../../validators/payment.validator';

export interface IPaymentService {
  startPayment(userId: string, orderId: string): Promise<IStartPaymentDTO>;
  verifyPayment(
    userId: string,
    orderId: string,
    input: VerifyPaymentInput,
  ): Promise<ICompletePurchaseDTO>;

  handleWebhook(
    provider: string,
    rawBody: Buffer,
    signature: string,
  ): Promise<void>;

  claimFreeOrder(
    userId: string,
    orderId: string,
  ): Promise<ICompletePurchaseDTO>;
}
