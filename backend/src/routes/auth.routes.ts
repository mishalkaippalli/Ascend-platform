import { ROUTES } from '../constants/routes';
import { Router } from 'express';

import { authController } from '../config/dependencies';
import { validate } from '../middlewares/validate.middleware';

import {
  signupSchema,
  loginSchema,
  verifyOtpSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  verifyResetOtpSchema,
  resetPasswordSchema
} from '../validators/auth.validator';

const router = Router();

router.post(
  ROUTES.AUTH.SIGNUP,
  validate(signupSchema),
  authController.signup.bind(authController),
);

router.post(
  ROUTES.AUTH.VERIFY_OTP,
  validate(verifyOtpSchema),
  authController.verifyEmailOtp.bind(authController),
);

router.post(
  ROUTES.AUTH.RESEND_OTP,
  validate(resendOtpSchema),
  authController.resendOtp.bind(authController),
);

router.post(
  ROUTES.AUTH.LOGIN,
  validate(loginSchema),
  authController.login.bind(authController),
);

router.post(
  ROUTES.AUTH.REFRESH,
   authController.refresh.bind(authController));

router.post(
  ROUTES.AUTH.LOGOUT,
  authController.logout.bind(authController),
);

router.post(
  ROUTES.AUTH.FORGOT_PASSWORD,
  validate(forgotPasswordSchema),
  authController.forgotPassword.bind(authController),
);

router.post(
  ROUTES.AUTH.VERIFY_RESET_OTP,
  validate(verifyResetOtpSchema),
  authController.verifyResetOtp.bind(authController),
);

router.post(
  ROUTES.AUTH.RESET_PASSWORD,
  validate(resetPasswordSchema),
  authController.resetPassword.bind(authController),
);


export default router;
