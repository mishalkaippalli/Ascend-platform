import { Router } from 'express';

import {
  authenticateMiddleware,
  authorizationMiddleware,
  orderController,
} from '../config/dependencies';
import { ROUTES } from '../constants/routes';
import { UserRole } from '../types/auth.types';

const router = Router();

router.use(
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
);

router.post(
  ROUTES.ORDERS.ROOT,
  orderController.createPendingOrderFromCart.bind(orderController),
);

router.get(ROUTES.ORDERS.BY_ID, orderController.getOrder.bind(orderController));

export default router;
