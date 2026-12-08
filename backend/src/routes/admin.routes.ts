import { ROUTES } from '../constants/routes';
import { Router } from 'express';

import {
  authenticateMiddleware,
  authorizationMiddleware,
  bookChapterController,
  bookController,
  publisherController,
  categoryController,
  userController,
} from '../config/dependencies';

import { UserRole } from '../types/auth.types';
import { adminBooksQuerySchema, reviewBookSchema } from '../validators/admin-book.validator';
import { createCategorySchema } from '../validators/category.validator';
import { validate, validateQuery } from '../middlewares/validate.middleware';
import {
  adminPublishersQuerySchema,
  publisherAccountStatusSchema,
  publisherApproveSchema,
  publisherRejectSchema,
} from '../validators/publisher.validator';

import { updateCategorySchema, updateCategoryStatusSchema } from '../validators/category.validator';
import {
  adminUserAccountStatusSchema,
  adminUsersQuerySchema,
} from '../validators/user.validator';

const router = Router();

router.get(
  ROUTES.ADMIN.USERS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  validateQuery(adminUsersQuerySchema),
  userController.getAdminUsers.bind(userController),
);

router.get(
  ROUTES.ADMIN.USER_BY_ID,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  userController.getAdminUserDetails.bind(userController),
);

router.patch(
  ROUTES.ADMIN.USER_ACCOUNT_STATUS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  validate(adminUserAccountStatusSchema),
  userController.updateAdminUserAccountStatus.bind(userController),
);

//ADMIN PUBLISHERS
// Retrieve the filtered publisher directory.
router.get(
  ROUTES.ADMIN.PUBLISHERS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  validateQuery(adminPublishersQuerySchema),
  publisherController.getAdminPublishers.bind(publisherController),
);

// Retrieve pending publishers
router.get(
  ROUTES.ADMIN.PENDING_PUBLISHERS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  publisherController.findPending.bind(publisherController),
);

router.get(
  ROUTES.ADMIN.PUBLISHER_BY_ID,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  publisherController.getAdminPublisherDetails.bind(publisherController),
);

// Approve a publisher 
router.patch(
  ROUTES.ADMIN.APPROVE_PUBLISHER,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  validate(publisherApproveSchema),
  publisherController.approvePublisher.bind(publisherController),
);

// Reject a publisher 
router.patch(
  ROUTES.ADMIN.REJECT_PUBLISHER,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  validate(publisherRejectSchema),
  publisherController.rejectPublisher.bind(publisherController),
);

router.get(
  ROUTES.ADMIN.PUBLISHER_REGISTRATION_DOCUMENT,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  publisherController.getRegistrationDocument.bind(publisherController),
);

router.patch(
  ROUTES.ADMIN.PUBLISHER_ACCOUNT_STATUS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  validate(publisherAccountStatusSchema),
  publisherController.setAccountStatus.bind(publisherController),
);

//ADMIN CATEGORIES
router.post(
  ROUTES.ADMIN.CATEGORIES,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  validate(createCategorySchema),
  categoryController.createCategory.bind(categoryController),
);

router.patch(
  ROUTES.ADMIN.CATEGORY_BY_ID,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  validate(updateCategorySchema),
  categoryController.updateCategory.bind(categoryController),
);

// Admin can activate or deactivate a category.
router.patch(
  ROUTES.ADMIN.CATEGORY_STATUS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  validate(updateCategoryStatusSchema),
  categoryController.updateCategoryStatus.bind(categoryController),
);

// Admin can view all categories, including inactive ones.
router.get(
  ROUTES.ADMIN.CATEGORIES,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  categoryController.getAllCategories.bind(categoryController),
);

router.get(
  ROUTES.ADMIN.BOOKS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  validateQuery(adminBooksQuerySchema),
  bookController.getAdminBooks.bind(bookController),
);

router.get(
  ROUTES.ADMIN.BOOK_BY_ID,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  bookController.getAdminBookDetails.bind(bookController),
);

router.get(
  ROUTES.ADMIN.BOOK_CHAPTER_BY_NUMBER,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  bookChapterController.getAdminChapterByNumber.bind(bookChapterController),
);

router.patch(
  ROUTES.ADMIN.BOOK_REVIEW,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  validate(reviewBookSchema),
  bookController.reviewBook.bind(bookController),
);

export default router;
