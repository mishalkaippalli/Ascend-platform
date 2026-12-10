import { ROUTES } from '../constants/routes';
import { Router, type RequestHandler } from 'express';
import { validate } from '../middlewares/validate.middleware';
import {
  publisherApplicationSchema,
  publisherSignupSchema,
} from '../validators/publisher.validator';
import { uploadPublisherDocument } from '../middlewares/publisher-document.middleware';
import { uploadPublisherPhoto } from '../middlewares/publisher-photo.middleware';
import {
  authenticateMiddleware,
  authorizationMiddleware,
  publisherController,
  bookController,
} from '../config/dependencies';
import { validateQuery } from '../middlewares/validate.middleware';
import { publisherBooksQuerySchema } from '../validators/publisher-book.validator';
import { UserRole } from '../types/auth.types';

export function createPublisherRouter(signupLimiter: RequestHandler) {
  const router = Router();

  // Publisher registration
  router.post(
    ROUTES.PUBLISHERS.SIGNUP,
    signupLimiter,
    uploadPublisherDocument,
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
    ROUTES.PUBLISHERS.MY_REGISTRATION_DOCUMENT,
    authenticateMiddleware.execute.bind(authenticateMiddleware),
    authorizationMiddleware.execute(UserRole.PUBLISHER),
    publisherController.getMyRegistrationDocument.bind(publisherController),
  );

  router.put(
    ROUTES.PUBLISHERS.MY_PHOTO,
    authenticateMiddleware.execute.bind(authenticateMiddleware),
    authorizationMiddleware.execute(UserRole.PUBLISHER),
    uploadPublisherPhoto,
    publisherController.uploadProfilePhoto.bind(publisherController),
  );

  router.delete(
    ROUTES.PUBLISHERS.MY_PHOTO,
    authenticateMiddleware.execute.bind(authenticateMiddleware),
    authorizationMiddleware.execute(UserRole.PUBLISHER),
    publisherController.removeProfilePhoto.bind(publisherController),
  );

  router.post(
    ROUTES.PUBLISHERS.RESUBMIT_VERIFICATION,
    authenticateMiddleware.execute.bind(authenticateMiddleware),
    authorizationMiddleware.execute(UserRole.PUBLISHER),
    uploadPublisherDocument,
    validate(publisherApplicationSchema),
    publisherController.resubmit.bind(publisherController),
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

  return router;
}
