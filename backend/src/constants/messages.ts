export const AUTH_MESSAGES = {
  AUTHENTICATION_REQUIRED: 'Authentication required',
  INVALID_OR_EXPIRED_OTP: 'Invalid or expired OTP',
  INVALID_CREDENTIALS: 'Invalid email or password',
  INVALID_REFRESH_TOKEN: 'Invalid refresh token',
  EMAIL_ALREADY_REGISTERED: 'An account with this email already exists',
} as const;

export const USER_MESSAGES = {
  NOT_FOUND: 'User not found',
  INVALID_ID: 'User ID is not valid',
} as const;

export const CATEGORY_MESSAGES = {
  NOT_FOUND: 'Category not found.',
  NAME_ALREADY_EXISTS: 'A category with this name already exists.',
  INVALID_SLUG_SOURCE: 'The category name must contain characters that can form a slug.',
  INVALID_ID: 'Invalid category ID.',
  LIST_RETRIEVED: 'Categories retrieved successfully.',
} as const;

export const PUBLISHER_MESSAGES = {
  INVALID_ID: 'Invalid publisher ID',
  INVALID_PUBLISHER_OR_ADMIN_ID: 'Invalid publisher or admin ID',
  APPLICATION_NOT_FOUND: 'Publisher application not found',
  APPLICATION_NOT_FOUND_OR_REVIEWED: 'Publisher application not found or already reviewed',
  REJECTION_REASON_REQUIRED: 'Rejection reason is required',
} as const;

export const VALIDATION_MESSAGES = {
  NAME_MAX_LENGTH: 'Name must not exceed 50 characters',
  EMAIL_REQUIRED_FORMAT: 'Please provide a valid email address',
  INVALID_EMAIL: 'Invalid email address',
  PASSWORD_MIN_LENGTH: 'Password must be at least 8 characters',
  PASSWORD_MAX_LENGTH: 'Password must not exceed 128 characters',
  OTP_LENGTH: 'OTP must be 6 digits',
} as const;
