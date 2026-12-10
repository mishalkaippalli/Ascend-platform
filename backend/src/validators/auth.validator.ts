import { VALIDATION_MESSAGES } from '../constants/messages';
import { z } from 'zod';

export const newPasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128, VALIDATION_MESSAGES.PASSWORD_MAX_LENGTH)
  .refine(
    (password) => password.trim().length > 0,
    'Password cannot be only whitespace',
  );

export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Name must be at least 3 characters')
    .max(50, VALIDATION_MESSAGES.NAME_MAX_LENGTH),

  email: z.string().trim().email(VALIDATION_MESSAGES.EMAIL_REQUIRED_FORMAT),

  password: newPasswordSchema,
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(128),
});

export const verifyOtpSchema = z.object({
  email: z.email(),
  otp: z.string().regex(/^\d{6}$/, VALIDATION_MESSAGES.OTP_LENGTH),
});

export const resendOtpSchema = z.object({
  email: z.email(),
  purpose: z.enum([
    'email_verification',
    'password_reset',
  ]),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email(VALIDATION_MESSAGES.INVALID_EMAIL),
});

export const verifyResetOtpSchema = z.object({
  email: z.string().email(VALIDATION_MESSAGES.INVALID_EMAIL),
  otp: z
    .string()
    .length(6, VALIDATION_MESSAGES.OTP_LENGTH)
    .regex(/^\d+$/, 'OTP must contain only digits'),
});

export const resetPasswordSchema = z.object({
  resetToken: z
    .string()
    .min(1, 'Reset token is required'),

  newPassword: newPasswordSchema,
});

export type SignupInput = z.infer<typeof signupSchema>;
