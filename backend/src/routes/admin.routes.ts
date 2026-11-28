import { ROUTES } from '../constants/routes';
import { Router } from 'express';

import {
  authenticateMiddleware,
  authorizationMiddleware,
  publisherController,
  categoryController
} from '../config/dependencies';

import { UserRole } from '../types/auth.types';
import { createCategorySchema } from '../validators/category.validator';
import { validate } from '../middlewares/validate.middleware';

import { updateCategorySchema, updateCategoryStatusSchema } from '../validators/category.validator';

const router = Router();

//ADMIN PUBLISHERS
// Retrieve all publishers 
router.get(
  ROUTES.ADMIN.PUBLISHERS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  publisherController.getAllPublishers.bind(publisherController),
);

// Retrieve pending publishers
router.get(
  ROUTES.ADMIN.PENDING_PUBLISHERS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  publisherController.findPending.bind(publisherController),
);

// Approve a publisher 
router.patch(
  ROUTES.ADMIN.APPROVE_PUBLISHER,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  publisherController.approvePublisher.bind(publisherController),
);

// Reject a publisher 
router.patch(
  ROUTES.ADMIN.REJECT_PUBLISHER,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.ADMIN),
  publisherController.rejectPublisher.bind(publisherController),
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

export default router;