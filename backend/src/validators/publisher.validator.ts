import { VALIDATION_MESSAGES } from '../constants/messages';
import { z } from 'zod';

export const publisherSignupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(50, VALIDATION_MESSAGES.NAME_MAX_LENGTH),

    email: z
      .string()
      .trim()
      .email(VALIDATION_MESSAGES.EMAIL_REQUIRED_FORMAT),

    password: z
      .string()
      .min(8, VALIDATION_MESSAGES.PASSWORD_MIN_LENGTH)
      .max(128, VALIDATION_MESSAGES.PASSWORD_MAX_LENGTH),

    publisherType: z.enum(['individual', 'organization']),

    organizationName: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(100, 'Organization name must not exceed 100 characters')
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.publisherType === 'organization' &&
      !data.organizationName
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['organizationName'],
        message: 'Organization name is required',
      });
    }
  });

export type PublisherSignupInput =
  z.infer<typeof publisherSignupSchema>;