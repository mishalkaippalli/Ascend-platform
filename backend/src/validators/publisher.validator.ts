import { VALIDATION_MESSAGES } from '../constants/messages';
import { z } from 'zod';
import { IPublisherDocumentUpload } from '../dtos/publisher.dto';
import { BadRequestError } from '../errors/bad-request.error';
import { PublisherType, PublisherVerificationStatus } from '../types/publisher.types';

export const MAX_REGISTRATION_DOCUMENT_SIZE = 10 * 1024 * 1024;
export const MAX_PROFILE_PHOTO_SIZE = 5 * 1024 * 1024;

export const publisherApplicationSchema = z
  .object({
    publisherType: z.enum(['individual', 'organization']),

    organizationName: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(100, 'Organization name must not exceed 100 characters')
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.publisherType === 'organization' && !data.organizationName) {
      ctx.addIssue({
        code: 'custom',
        path: ['organizationName'],
        message: 'Organization name is required',
      });
    }
  });

export const publisherSignupSchema = publisherApplicationSchema.safeExtend({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(50, VALIDATION_MESSAGES.NAME_MAX_LENGTH),
  email: z.string().trim().email(VALIDATION_MESSAGES.EMAIL_REQUIRED_FORMAT),
  password: z
    .string()
    .min(8, VALIDATION_MESSAGES.PASSWORD_MIN_LENGTH)
    .max(128, VALIDATION_MESSAGES.PASSWORD_MAX_LENGTH),
});

export const publisherApproveSchema = z.object({
  documentId: z.uuid(),
  documentReviewed: z.literal(true),
});

export const publisherRejectSchema = z.object({
  reason: z.string().trim().min(1).max(1000),
  documentId: z.uuid().nullable().default(null),
});

export const publisherAccountStatusSchema = z.object({
  isActive: z.boolean(),
});

export const adminPublishersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  search: z
    .string()
    .trim()
    .max(100)
    .transform((value) => value || undefined)
    .optional(),
  verificationStatus: z.enum(PublisherVerificationStatus).optional(),
  accountStatus: z.enum(['active', 'blocked']).optional(),
  publisherType: z.enum(PublisherType).optional(),
});

const DOCUMENT_FORMATS = new Map([
  ['application/pdf', { extension: 'pdf', signature: Buffer.from('%PDF-') }],
  [
    'image/jpeg',
    { extension: 'jpg', signature: Buffer.from([0xff, 0xd8, 0xff]) },
  ],
  [
    'image/png',
    {
      extension: 'png',
      signature: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    },
  ],
]);

export function registrationDocumentFilename(contentType: string) {
  const extension = DOCUMENT_FORMATS.get(contentType)?.extension ?? 'bin';
  return `publisher-registration.${extension}`;
}

function detectUploadContentType(file: IPublisherDocumentUpload) {
  return [...DOCUMENT_FORMATS].find(
    ([contentType, { signature }]) =>
      (file.mimetype === contentType ||
        file.mimetype === 'application/octet-stream') &&
      file.buffer.subarray(0, signature.length).equals(signature),
  )?.[0];
}

export function validateRegistrationDocument(file: IPublisherDocumentUpload) {
  if (file.buffer.length > MAX_REGISTRATION_DOCUMENT_SIZE) {
    throw new BadRequestError('Registration document must be 10 MB or smaller');
  }

  const contentType = detectUploadContentType(file);
  if (!contentType) {
    throw new BadRequestError(
      'Upload a valid PDF, JPEG, or PNG registration document',
    );
  }
  return {
    originalFilename:
      file.originalname
        .replace(/[\p{C}]/gu, '')
        .trim()
        .slice(0, 255) || 'Registration document',
    sizeBytes: file.buffer.length,
    contentType,
  };
}

export function validatePublisherPhoto(file: IPublisherDocumentUpload) {
  if (file.buffer.length > MAX_PROFILE_PHOTO_SIZE) {
    throw new BadRequestError('Profile photo must be 5 MB or smaller');
  }

  const contentType = detectUploadContentType(file);
  if (contentType !== 'image/jpeg' && contentType !== 'image/png') {
    throw new BadRequestError('Upload a valid JPEG or PNG profile photo');
  }

  return contentType;
}
