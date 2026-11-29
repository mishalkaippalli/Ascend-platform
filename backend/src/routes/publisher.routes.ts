import { ROUTES } from '../constants/routes';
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
  ROUTES.PUBLISHERS.SIGNUP,
  validate(publisherSignupSchema),
  publisherController.signup.bind(publisherController),
);

router.get(
  ROUTES.PUBLISHERS.MY_VERIFICATION,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  publisherController.getMyVerificationStatus.bind(publisherController),
);

router.get(
  ROUTES.PUBLISHERS.ME,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  publisherController.getMyProfile.bind(publisherController),
);

router.get(
  ROUTES.PUBLISHERS.MY_BOOKS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validateQuery(publisherBooksQuerySchema),
  bookController.getPublisherBooks.bind(bookController),
);

router.get(
  ROUTES.PUBLISHERS.MY_BOOK_BY_ID,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  bookController.getPublisherBookDetails.bind(bookController),
);

export default router;