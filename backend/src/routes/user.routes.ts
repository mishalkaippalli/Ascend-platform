import { ROUTES } from '../constants/routes';
import { Router } from 'express';

import {
  authenticateMiddleware,
  authorizationMiddleware,
  bookRatingReviewController,
  chapterReadingPositionController,
  myBooksController,
  purchasedBookController,
  readingProgressController,
  userController,
} from '../config/dependencies';
import { validate, validateQuery } from '../middlewares/validate.middleware';
import { uploadProfilePhoto } from '../middlewares/profile-photo.middleware';
import { UserRole } from '../types/auth.types';
import { saveBookRatingReviewSchema } from '../validators/book-rating-review.validator';
import {
  saveChapterMediaPositionSchema,
  saveChapterTextPositionSchema,
} from '../validators/chapter-reading-position.validator';
import { myBooksQuerySchema } from '../validators/my-books.validator';
import { updateUserProfileSchema } from '../validators/user.validator';

const router = Router();

router.get(
  ROUTES.USERS.ME,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  userController.getCurrentUser.bind(userController),
);

router.patch(
  ROUTES.USERS.ME,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  validate(updateUserProfileSchema),
  userController.updateUserProfile.bind(userController),
);

router.get(
  ROUTES.USERS.MY_PHOTO,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  userController.getUserPhoto.bind(userController),
);

router.post(
  ROUTES.USERS.MY_PHOTO,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  uploadProfilePhoto,
  userController.uploadUserPhoto.bind(userController),
);

router.get(
  ROUTES.USERS.MY_BOOKS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  validateQuery(myBooksQuerySchema),
  myBooksController.getMyBooks.bind(myBooksController),
);

router.get(
  ROUTES.USERS.MY_BOOK_BY_ID,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  purchasedBookController.getOverview.bind(purchasedBookController),
);

router.get(
  ROUTES.USERS.MY_BOOK_REVIEW,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  bookRatingReviewController.getMyReview.bind(bookRatingReviewController),
);

router.put(
  ROUTES.USERS.MY_BOOK_REVIEW,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  validate(saveBookRatingReviewSchema),
  bookRatingReviewController.saveMyReview.bind(bookRatingReviewController),
);

router.delete(
  ROUTES.USERS.MY_BOOK_REVIEW,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  bookRatingReviewController.deleteMyReview.bind(bookRatingReviewController),
);

router.get(
  ROUTES.USERS.MY_BOOK_CHAPTER_BY_NUMBER,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  purchasedBookController.getChapter.bind(purchasedBookController),
);

router.get(
  ROUTES.USERS.MY_BOOK_PROGRESS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  readingProgressController.getProgress.bind(readingProgressController),
);

router.put(
  ROUTES.USERS.MY_BOOK_CHAPTER_COMPLETION,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  readingProgressController.markChapterComplete.bind(readingProgressController),
);

router.delete(
  ROUTES.USERS.MY_BOOK_CHAPTER_COMPLETION,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  readingProgressController.unmarkChapterComplete.bind(
    readingProgressController,
  ),
);

router.put(
  ROUTES.USERS.MY_BOOK_CHAPTER_POSITION,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  readingProgressController.saveLastOpenedChapter.bind(
    readingProgressController,
  ),
);

router.get(
  ROUTES.USERS.MY_BOOK_CHAPTER_TEXT_POSITION,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  chapterReadingPositionController.getTextPosition.bind(
    chapterReadingPositionController,
  ),
);

router.put(
  ROUTES.USERS.MY_BOOK_CHAPTER_TEXT_POSITION,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  validate(saveChapterTextPositionSchema),
  chapterReadingPositionController.saveTextPosition.bind(
    chapterReadingPositionController,
  ),
);

router.get(
  ROUTES.USERS.MY_BOOK_CHAPTER_MEDIA_POSITION,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  chapterReadingPositionController.getMediaPosition.bind(
    chapterReadingPositionController,
  ),
);

router.put(
  ROUTES.USERS.MY_BOOK_CHAPTER_MEDIA_POSITION,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  validate(saveChapterMediaPositionSchema),
  chapterReadingPositionController.saveMediaPosition.bind(
    chapterReadingPositionController,
  ),
);

export default router;
