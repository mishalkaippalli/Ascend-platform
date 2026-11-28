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
  '/create',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(createBookSchema),
  bookController.createBook.bind(bookController),
);

router.patch(
  '/:bookId',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(updateBookSchema),
  bookController.updateBook.bind(bookController),
);

router.delete(
  '/:bookId',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  bookController.deleteBook.bind(bookController),
);

router.post(
  '/:bookId/assets/upload-url',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(generateBookAssetUploadUrlSchema),
  bookController.generateAssetUploadUrl.bind(bookController),
);

router.post(
  '/:bookId/assets/complete',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  validate(completeBookAssetUploadSchema),
  bookController.completeAssetUpload.bind(bookController),
);

router.post(
  '/:bookId/submit',
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.PUBLISHER),
  bookController.submitBook.bind(bookController),
);

export default router;
