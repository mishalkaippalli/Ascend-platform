import { ROUTES } from '../constants/routes';
import { Router } from 'express';

import {
  bookChapterController,
  authenticateMiddleware,
  authorizationMiddleware,
} from '../config/dependencies';

import { UserRole } from '../types/auth.types';
import { validate } from '../middlewares/validate.middleware';

import {
  createBookChapterSchema,
  updateBookChapterSchema,
  generateChapterMediaUploadUrlSchema,
  completeChapterMediaUploadSchema,
} from '../validators/book-chapter.validator';

const router = Router();

// Create a chapter belonging to a publisher's book.
router.post(
  ROUTES.BOOKS.CHAPTERS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(createBookChapterSchema),
  bookChapterController.createChapter.bind(bookChapterController),
);

// Update an existing chapter.
router.patch(
  ROUTES.BOOKS.CHAPTER_BY_NUMBER,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(updateBookChapterSchema),
  bookChapterController.updateChapter.bind(bookChapterController),
);

// Delete an existing chapter.
router.delete(
  ROUTES.BOOKS.CHAPTER_BY_NUMBER,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  bookChapterController.deleteChapter.bind(bookChapterController),
);

// Retrieve all chapters belonging to the publisher's book.
router.get(
  ROUTES.BOOKS.CHAPTERS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  bookChapterController.getChaptersByBookId.bind(
    bookChapterController,
  ),
);

// Retrieve one chapter belonging to the publisher's book.
router.get(
  ROUTES.BOOKS.CHAPTER_BY_NUMBER,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  bookChapterController.getChapterByNumber.bind(
    bookChapterController,
  ),
);

// Generate a presigned URL for chapter media upload.
router.post(
  ROUTES.BOOKS.CHAPTER_MEDIA_UPLOAD_URL,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(generateChapterMediaUploadUrlSchema),
  bookChapterController.generateChapterMediaUploadUrl.bind(
    bookChapterController,
  ),
);

// Verify the uploaded media and save its metadata.
router.post(
  ROUTES.BOOKS.CHAPTER_MEDIA_COMPLETE,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(completeChapterMediaUploadSchema),
  bookChapterController.completeChapterMediaUpload.bind(
    bookChapterController,
  ),
);

export default router;
