import { z } from 'zod';

const positiveInteger = z
  .string()
  .regex(/^\d+$/)
  .pipe(z.coerce.number<string>().int().min(1));

export const bookReviewsQuerySchema = z.object({
  page: positiveInteger.default(1),
  limit: positiveInteger.pipe(z.number().max(50)).default(10),
});

export type BookReviewsQuery = z.infer<typeof bookReviewsQuerySchema>;

export const saveBookRatingReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  reviewText: z.string().trim().optional(),
});

export type SaveBookRatingReviewBody = z.infer<
  typeof saveBookRatingReviewSchema
>;
