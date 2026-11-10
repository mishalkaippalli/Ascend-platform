
import { z } from 'zod';
import type { BookAssetType } from '../dtos/book-asset.dto';

// Each asset type has its own set of permitted MIME types.
const allowedContentTypes: Record<BookAssetType, string[]> = {
  coverImage: ['image/jpeg', 'image/png', 'image/webp'],
  promotionalVideo: ['video/mp4'],
  audioPreview: ['audio/mpeg'],
};

export const generateBookAssetUploadUrlSchema = z
  .object({
    assetType: z.enum([
      'coverImage',
      'promotionalVideo',
      'audioPreview',
    ]),
    contentType: z.string().min(1, 'Content type is required'),
  })
  .superRefine((data, ctx) => {
    // Check whether the MIME type is allowed for the selected asset.
    if (!allowedContentTypes[data.assetType].includes(data.contentType)) {
      ctx.addIssue({
        code: 'custom',
        path: ['contentType'],
        message: `Invalid content type for ${data.assetType}`,
      });
    }
  });

// Common validation for S3 object keys.
const completeUploadKeySchema = z
  .string()
  .min(1, 'S3 object key is required')
  .max(1024, 'S3 object key is too long');

// Duration must be a positive integer.
const durationSchema = z
  .number()
  .int('Duration must be an integer')
  .positive('Duration must be greater than zero');

// Validate completion requests according to their asset type.
export const completeBookAssetUploadSchema = z.discriminatedUnion(
  'assetType',
  [
    z.object({
      assetType: z.literal('coverImage'),
      key: completeUploadKeySchema,
    }),

    z.object({
      assetType: z.literal('promotionalVideo'),
      key: completeUploadKeySchema,
      durationSeconds: durationSchema,
    }),

    z.object({
      assetType: z.literal('audioPreview'),
      key: completeUploadKeySchema,
      durationSeconds: durationSchema,
    }),
  ],
);
