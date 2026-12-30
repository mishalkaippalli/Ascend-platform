import { z } from 'zod';
import { chapterCompletionParamsSchema } from './reading-progress.validator';

export const chapterMediaPositionParamsSchema =
  chapterCompletionParamsSchema.extend({
    mediaType: z.enum(['audio', 'video']),
  });

export const saveChapterMediaPositionSchema = z.object({
  seconds: z.number().finite().min(0),
});

export type SaveChapterMediaPositionBody = z.infer<
  typeof saveChapterMediaPositionSchema
>;

export const saveChapterTextPositionSchema = z.object({
  characterOffset: z.number().int().min(0).default(0),
  paragraphIndex: z.number().int().min(0),
});

export type SaveChapterTextPositionBody = z.infer<
  typeof saveChapterTextPositionSchema
>;
