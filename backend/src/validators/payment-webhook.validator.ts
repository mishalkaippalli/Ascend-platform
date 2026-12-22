import { z } from 'zod';

export const razorpayWebhookEventSchema = z.object({
  event: z.string().min(1),
});

export const razorpayCapturedPaymentSchema = z.object({
  event: z.literal('payment.captured'),
  payload: z.object({
    payment: z.object({
      entity: z.object({
        id: z.string().min(1).max(100),
        order_id: z.string().min(1).max(100),
      }),
    }),
  }),
});
