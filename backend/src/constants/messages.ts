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
  PROFILE_NOT_FOUND: 'Publisher profile not found.',
  CHAPTER_MANAGEMENT_APPROVAL_REQUIRED: 'Your publisher account must be approved before managing chapters.',
} as const;

export const VALIDATION_MESSAGES = {
  NAME_MAX_LENGTH: 'Name must not exceed 50 characters',
  EMAIL_REQUIRED_FORMAT: 'Please provide a valid email address',
  INVALID_EMAIL: 'Invalid email address',
  PASSWORD_MIN_LENGTH: 'Password must be at least 8 characters',
  PASSWORD_MAX_LENGTH: 'Password must not exceed 128 characters',
  OTP_LENGTH: 'OTP must be 6 digits',
  INVALID_CATEGORY_ID: 'Invalid category ID',
  BOOK_AUTHOR_REQUIRED: 'At least one author is required',
  BOOK_CATEGORY_REQUIRED: 'At least one category is required',
  BOOK_DUPLICATE_AUTHORS: 'Duplicate authors are not allowed',
  BOOK_DUPLICATE_CATEGORIES: 'Duplicate categories are not allowed',
} as const;

export const BOOK_MESSAGES = {
  NOT_FOUND: 'Book not found.',
  INVALID_ID: 'Invalid book ID.',
  INVALID_SLUG: 'Invalid book slug.',
  TITLE_REQUIRED: 'Book title is required.',
  INVALID_SLUG_SOURCE: 'The book title must contain characters that can form a slug.',
  INVALID_AUTHOR_IDS: 'One or more author IDs are invalid.',
  INVALID_CATEGORY_IDS: 'One or more category IDs are invalid.',
  INVALID_PUBLISHER_AUTHORS: 'One or more authors are invalid or do not belong to your publisher account.',
  AUTHOR_REQUIRED: 'At least one author is required.',
  DUPLICATE_AUTHORS: 'Duplicate authors are not allowed.',
  DUPLICATE_CATEGORIES: 'Duplicate categories are not allowed.',
  ASSET_MODIFICATION_REQUIRES_EDITABLE_STATUS: 'Book assets can only be modified while the book is in draft or rejected status.',
  SALE_PRICE_MUST_BE_LOWER: 'Sale price must be lower than the regular price.',
} as const;

export const BOOK_CHAPTER_MESSAGES = {
  NOT_FOUND: 'Chapter not found.',
  INVALID_NUMBER: 'Invalid chapter number.',
  NUMBER_MUST_BE_POSITIVE_INTEGER: 'Chapter number must be a positive integer.',
} as const;

export const AUTHOR_MESSAGES = {
  NOT_FOUND: 'Author not found',
  INVALID_ID: 'Invalid author ID',
} as const;
