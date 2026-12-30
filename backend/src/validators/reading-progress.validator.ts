import { z } from 'zod';

export const bookProgressParamsSchema = z.object({
  bookId: z.string().regex(/^[a-f\d]{24}$/i),
});

export const chapterCompletionParamsSchema = bookProgressParamsSchema.extend({
  chapterNumber: z
    .string()
    .regex(/^\d+$/)
    .pipe(z.coerce.number<string>().int().min(1)),
});
