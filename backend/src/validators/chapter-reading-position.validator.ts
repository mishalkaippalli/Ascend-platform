import { z } from 'zod';

export const saveChapterTextPositionSchema = z.object({
  paragraphIndex: z.number().int().min(0),
});

export type SaveChapterTextPositionBody = z.infer<
  typeof saveChapterTextPositionSchema
>;
