import { raw, Router } from 'express';

import { paymentController } from '../config/dependencies';
import { ROUTES } from '../constants/routes';

const router = Router();

router.post(
  ROUTES.WEBHOOKS.RAZORPAY,
  raw({ type: 'application/json', limit: '100kb' }),
  paymentController.handleRazorpayWebhook.bind(paymentController),
);

export default router;
