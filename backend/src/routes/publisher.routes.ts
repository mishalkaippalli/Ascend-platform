import { Router } from 'express';
import { validate } from '../middlewares/validate.middleware';
import { publisherSignupSchema } from '../validators/publisher.validator';
import {
  authenticateMiddleware,
  authorizationMiddleware,
  publisherController,
  bookController
} from '../config/dependencies';
import { validateQuery } from '../middlewares/validate.middleware';
import { publisherBooksQuerySchema } from '../validators/publisher-book.validator';
import { UserRole } from '../types/auth.types';

const router = Router();

// Publisher registration
router.post(
  '/signup',
  validate(publisherSignupSchema),
  publisherController.signup.bind(publisherController),
);

router.get(
  '/me/verification',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  publisherController.getMyVerificationStatus.bind(publisherController),
);

router.get(
  '/me',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  publisherController.getMyProfile.bind(publisherController),
);

router.get(
  '/me/books',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validateQuery(publisherBooksQuerySchema),
  bookController.getPublisherBooks.bind(bookController),
);

router.get(
  '/me/books/:bookId',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  bookController.getPublisherBookDetails.bind(bookController),
);

export default router;