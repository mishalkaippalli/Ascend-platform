import { Router } from 'express';

import {
  authenticateMiddleware,
  authorizationMiddleware,
  orderController,
  paymentController,
} from '../config/dependencies';
import { ROUTES } from '../constants/routes';
import { validate } from '../middlewares/validate.middleware';
import { UserRole } from '../types/auth.types';
import { verifyPaymentSchema } from '../validators/payment.validator';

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

router.post(
  ROUTES.ORDERS.START_PAYMENT,
  paymentController.startPayment.bind(paymentController),
);

router.post(
  ROUTES.ORDERS.VERIFY_PAYMENT,
  validate(verifyPaymentSchema),
  paymentController.verifyPayment.bind(paymentController),
);

router.post(
  ROUTES.ORDERS.CLAIM_FREE,
  paymentController.claimFreeOrder.bind(paymentController),
);

export default router;
