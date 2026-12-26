import { z } from 'zod';

const positiveInteger = z
  .string()
  .regex(/^\d+$/)
  .pipe(z.coerce.number<string>().int().min(1));

export const myBooksQuerySchema = z.object({
  page: positiveInteger.default(1),
  limit: positiveInteger.pipe(z.number().max(50)).default(10),
});

export type MyBooksQuery = z.infer<typeof myBooksQuerySchema>;
