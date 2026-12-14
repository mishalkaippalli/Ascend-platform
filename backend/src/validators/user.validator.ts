import { z } from 'zod';
import { signupSchema } from './auth.validator';

export const updateUserProfileSchema = signupSchema
  .pick({ name: true })
  .strict();

export const adminUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().max(100).optional(),
  accountStatus: z.enum(['active', 'blocked']).optional(),
  sort: z.enum(['newest', 'oldest']).default('newest'),
});

export const adminUserAccountStatusSchema = z.strictObject({
  isActive: z.boolean(),
});
