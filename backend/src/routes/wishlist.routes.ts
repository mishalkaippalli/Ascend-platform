import { Router } from 'express';

import {
  authenticateMiddleware,
  authorizationMiddleware,
  wishlistController,
} from '../config/dependencies';
import { ROUTES } from '../constants/routes';
import { validateQuery } from '../middlewares/validate.middleware';
import { UserRole } from '../types/auth.types';
import {
  wishlistQuerySchema,
  wishlistStatusQuerySchema,
} from '../validators/wishlist.validator';

const router = Router();

router.get(
  ROUTES.WISHLIST.ROOT,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  validateQuery(wishlistQuerySchema),
  wishlistController.getWishlist.bind(wishlistController),
);

router.get(
  ROUTES.WISHLIST.STATUS,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  validateQuery(wishlistStatusQuerySchema),
  wishlistController.getWishlistStatus.bind(wishlistController),
);

router.put(
  ROUTES.WISHLIST.BY_BOOK_ID,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  wishlistController.saveBook.bind(wishlistController),
);

router.delete(
  ROUTES.WISHLIST.BY_BOOK_ID,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  wishlistController.removeBook.bind(wishlistController),
);

export default router;
