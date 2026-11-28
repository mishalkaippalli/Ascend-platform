import { z } from 'zod';

// Maximum reading content size: 4 MiB.
const MAX_READING_CONTENT_SIZE = 4 * 1024 * 1024;

// Reusable validation rules.
const titleSchema = z
  .string()
  .trim()
  .min(1, 'Chapter title is required')
  .max(200, 'Chapter title cannot exceed 200 characters');

const summarySchema = z
  .string()
  .trim()
  .max(1000, 'Chapter summary cannot exceed 1000 characters');

const readingContentSchema = z
  .string()
  .refine(
    (content) => content.trim().length > 0,
    'Chapter reading content is required',
  )
  .refine(
    (content) =>
      Buffer.byteLength(content, 'utf8') <= MAX_READING_CONTENT_SIZE,
    'Chapter reading content cannot exceed 4 MiB',
  );

// Validates chapter creation requests.
export const createBookChapterSchema = z.object({
  chapterNumber: z
    .number()
    .int('Chapter number must be an integer')
    .positive('Chapter number must be greater than zero'),

  title: titleSchema,

  summary: summarySchema.optional(),

  readingContent: readingContentSchema,
});

// Validates chapter update requests.
export const updateBookChapterSchema = z
  .object({
    title: titleSchema.optional(),

    summary: summarySchema.optional(),

    readingContent: readingContentSchema.optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    'At least one field must be provided for an update',
  );

  const chapterMediaTypeSchema = z.enum(['audio', 'video']);

export const generateChapterMediaUploadUrlSchema = z.object({
  mediaType: chapterMediaTypeSchema,
});

export const completeChapterMediaUploadSchema = z.object({
  mediaType: chapterMediaTypeSchema,

  key: z.string()
    .trim()
    .min(1, 'Storage key is required.')
    .max(1024, 'Storage key is too long.'),

  durationSeconds: z.number()
    .int('Duration must be an integer.')
    .positive('Duration must be greater than zero.'),
});