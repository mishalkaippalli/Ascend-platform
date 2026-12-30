import { z } from 'zod';

export const saveChapterTextPositionSchema = z.object({
  characterOffset: z.number().int().min(0).default(0),
  paragraphIndex: z.number().int().min(0),
});

export type SaveChapterTextPositionBody = z.infer<
  typeof saveChapterTextPositionSchema
>;
