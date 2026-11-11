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

// Retrieve all chapters belonging to a book.
router.get(
  '/:bookId/chapters',
  bookChapterController.getChaptersByBookId.bind(bookChapterController),
);

// Retrieve one chapter by its number.
router.get(
  '/:bookId/chapters/:chapterNumber',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  bookChapterController.getChapterByNumber.bind(bookChapterController),
);

export default router;
