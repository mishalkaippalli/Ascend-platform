import { z } from 'zod';

export const wishlistBookIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/);

const positiveInteger = z
  .string()
  .regex(/^\d+$/)
  .pipe(z.coerce.number<string>().int().min(1));

export const wishlistQuerySchema = z.object({
  page: positiveInteger.default(1),
  limit: positiveInteger.pipe(z.number().max(50)).default(10),
});

export type WishlistQuery = z.infer<typeof wishlistQuerySchema>;

export const wishlistStatusQuerySchema = z.object({
  bookIds: z
    .string()
    .transform((value) => value.split(','))
    .pipe(z.array(wishlistBookIdSchema).min(1).max(50)),
});

export type WishlistStatusQuery = z.infer<typeof wishlistStatusQuerySchema>;
