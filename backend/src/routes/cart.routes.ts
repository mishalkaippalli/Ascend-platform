import { Router } from 'express';

import {
  authenticateMiddleware,
  authorizationMiddleware,
  cartController,
} from '../config/dependencies';
import { ROUTES } from '../constants/routes';
import { UserRole } from '../types/auth.types';

const router = Router();

router.use(
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
);

router.get(ROUTES.CART.ROOT, cartController.getCart.bind(cartController));
router.put(ROUTES.CART.BY_BOOK_ID, cartController.addBook.bind(cartController));
router.delete(
  ROUTES.CART.BY_BOOK_ID,
  cartController.removeBook.bind(cartController),
);

export default router;
