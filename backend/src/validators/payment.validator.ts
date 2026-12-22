import { z } from 'zod';

export const verifyPaymentSchema = z.object({
  provider: z.literal('razorpay'),
  payment: z.object({
    paymentId: z.string().min(1).max(100),
    signature: z.string().regex(/^[0-9a-fA-F]{64}$/),
  }),
});

export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
