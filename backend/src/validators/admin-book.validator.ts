import { z } from 'zod';
import { BookStatus } from '../types/book.types';

const submissionCount = z.number();

export const reviewBookSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('verify'),
    submissionCount,
  }),
  z.object({
    action: z.literal('reject'),
    submissionCount,
    reason: z.string(),
  }),
  z.object({
    action: z.literal('publish'),
    submissionCount,
  }),
]);

export const adminBooksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z
    .enum([
      BookStatus.PENDING_REVIEW,
      BookStatus.APPROVED,
      BookStatus.REJECTED,
      BookStatus.PUBLISHED,
    ])
    .default(BookStatus.PENDING_REVIEW),
  search: z
    .string()
    .trim()
    .max(100)
    .transform((value) => value || undefined)
    .optional(),
});
