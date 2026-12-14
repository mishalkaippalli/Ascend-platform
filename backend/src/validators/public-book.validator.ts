import { z } from 'zod';

const positiveInteger = z
  .string()
  .regex(/^\d+$/)
  .pipe(z.coerce.number<string>().int().min(1));

export const publicBooksQuerySchema = z.object({
  page: positiveInteger.default(1),
  limit: positiveInteger.pipe(z.number().max(50)).default(10),
  categoryId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/)
    .optional(),
  search: z.string().trim().max(100).optional(),
});
