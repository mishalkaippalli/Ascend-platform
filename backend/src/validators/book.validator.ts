import { AUTHOR_MESSAGES, VALIDATION_MESSAGES } from '../constants/messages';
import { z } from 'zod';

// Keep the preview length consistent when creating or editing a book.
const bookPreviewTextSchema = z
  .string()
  .trim()
  .min(200, 'Preview text must contain at least 200 characters.')
  .max(5000, 'Preview text cannot exceed 5,000 characters.');

export const createBookSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(10000),

  authorIds: z
    .array(
      z.string().regex(/^[0-9a-fA-F]{24}$/, AUTHOR_MESSAGES.INVALID_ID),
    )
    .min(1, VALIDATION_MESSAGES.BOOK_AUTHOR_REQUIRED)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      VALIDATION_MESSAGES.BOOK_DUPLICATE_AUTHORS,
    ),

  // Validate category IDs just like author IDs.
  categoryIds: z
    .array(
      z.string().regex(/^[0-9a-fA-F]{24}$/, VALIDATION_MESSAGES.INVALID_CATEGORY_ID),
    )
    .min(1, VALIDATION_MESSAGES.BOOK_CATEGORY_REQUIRED)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      VALIDATION_MESSAGES.BOOK_DUPLICATE_CATEGORIES,
    ),

  price: z.number().finite().nonnegative(),
  salePrice: z.number().finite().nonnegative().optional(),

  language: z.string().trim().min(1).max(50),
  previewText: bookPreviewTextSchema,
});

export const updateBookSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),

    description: z.string().trim().min(1).max(10000).optional(),

    authorIds: z
      .array(z.string().regex(/^[0-9a-fA-F]{24}$/, AUTHOR_MESSAGES.INVALID_ID))
      .min(1, VALIDATION_MESSAGES.BOOK_AUTHOR_REQUIRED)
      .refine(
        (ids) => new Set(ids).size === ids.length,
        VALIDATION_MESSAGES.BOOK_DUPLICATE_AUTHORS,
      )
      .optional(),

    categoryIds: z
      .array(z.string().regex(/^[0-9a-fA-F]{24}$/, VALIDATION_MESSAGES.INVALID_CATEGORY_ID))
      .min(1, VALIDATION_MESSAGES.BOOK_CATEGORY_REQUIRED)
      .refine(
        (ids) => new Set(ids).size === ids.length,
        VALIDATION_MESSAGES.BOOK_DUPLICATE_CATEGORIES,
      )
      .optional(),

    price: z.number().finite().nonnegative().optional(),

    salePrice: z.number().finite().nonnegative().nullable().optional(),

    language: z.string().trim().min(1).max(50).optional(),

    previewText: bookPreviewTextSchema.optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    {
      message: 'At least one field must be provided.',
    },
  );
