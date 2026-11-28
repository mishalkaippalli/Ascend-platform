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
  '/:bookId/chapters',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(createBookChapterSchema),
  bookChapterController.createChapter.bind(bookChapterController),
);

// Update an existing chapter.
router.patch(
  '/:bookId/chapters/:chapterNumber',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(updateBookChapterSchema),
  bookChapterController.updateChapter.bind(bookChapterController),
);

// Delete an existing chapter.
router.delete(
  '/:bookId/chapters/:chapterNumber',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  bookChapterController.deleteChapter.bind(bookChapterController),
);

// Retrieve all chapters belonging to the publisher's book.
router.get(
  '/:bookId/chapters',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  bookChapterController.getChaptersByBookId.bind(
    bookChapterController,
  ),
);

// Retrieve one chapter belonging to the publisher's book.
router.get(
  '/:bookId/chapters/:chapterNumber',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  bookChapterController.getChapterByNumber.bind(
    bookChapterController,
  ),
);

// Generate a presigned URL for chapter media upload.
router.post(
  '/:bookId/chapters/:chapterNumber/media/upload-url',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(generateChapterMediaUploadUrlSchema),
  bookChapterController.generateChapterMediaUploadUrl.bind(
    bookChapterController,
  ),
);

// Verify the uploaded media and save its metadata.
router.post(
  '/:bookId/chapters/:chapterNumber/media/complete',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(completeChapterMediaUploadSchema),
  bookChapterController.completeChapterMediaUpload.bind(
    bookChapterController,
  ),
);

export default router;
