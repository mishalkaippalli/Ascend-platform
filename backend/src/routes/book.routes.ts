import { ROUTES } from '../constants/routes';
import { Router } from 'express';

import {
  authenticateMiddleware,
  authorizationMiddleware,
  bookController,
} from '../config/dependencies';

import { UserRole } from '../types/auth.types';
import { validate } from '../middlewares/validate.middleware';
import { createBookSchema, updateBookSchema } from '../validators/book.validator';
import {
  generateBookAssetUploadUrlSchema,
  completeBookAssetUploadSchema
} from '../validators/book-asset.validator';

const router = Router();

router.post(
  ROUTES.BOOKS.CREATE,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(createBookSchema),
  bookController.createBook.bind(bookController),
);

router.patch(
  ROUTES.BOOKS.BY_ID,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(updateBookSchema),
  bookController.updateBook.bind(bookController),
);

router.delete(
  ROUTES.BOOKS.BY_ID,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  bookController.deleteBook.bind(bookController),
);

router.post(
  ROUTES.BOOKS.ASSET_UPLOAD_URL,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(generateBookAssetUploadUrlSchema),
  bookController.generateAssetUploadUrl.bind(bookController),
);

router.post(
  ROUTES.BOOKS.ASSET_COMPLETE,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(completeBookAssetUploadSchema),
  bookController.completeAssetUpload.bind(bookController),
);

router.post(
  ROUTES.BOOKS.SUBMIT,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  bookController.submitBook.bind(bookController),
);

export default router;
