import { z } from 'zod';
import { BookStatus } from '../types/book.types';

export const publisherBooksQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .default(10),

  status: z.nativeEnum(BookStatus).optional(),

  search: z
    .string()
    .trim()
    .max(100)
    .transform((value) => value || undefined)
    .optional(),

  sortBy: z
    .enum(['createdAt', 'updatedAt'])
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('desc'),
});