import { ROUTES } from '../constants/routes';
import { Router } from 'express';

import {
  authController,
  type createLoginRateLimiters,
} from '../config/dependencies';
import { validate } from '../middlewares/validate.middleware';

import {
  signupSchema,
  loginSchema,
  verifyOtpSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  verifyResetOtpSchema,
  resetPasswordSchema,
} from '../validators/auth.validator';

export function createAuthRouter(
  limiters: ReturnType<typeof createLoginRateLimiters>,
) {
  const router = Router();

  router.post(
    ROUTES.AUTH.SIGNUP,
    limiters.signupByIp,
    validate(signupSchema),
    authController.signup.bind(authController),
  );

  router.post(
    ROUTES.AUTH.VERIFY_OTP,
    limiters.verifyEmailOtpByIp,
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
    limiters.byIp,
    validate(loginSchema),
    limiters.byIpAndEmail,
    authController.login.bind(authController),
  );

  router.post(
    ROUTES.AUTH.REFRESH,
    limiters.refreshByIp,
    authController.refresh.bind(authController),
  );

  router.post(ROUTES.AUTH.LOGOUT, authController.logout.bind(authController));

  router.post(
    ROUTES.AUTH.FORGOT_PASSWORD,
    limiters.forgotPasswordByIp,
    validate(forgotPasswordSchema),
    authController.forgotPassword.bind(authController),
  );

  router.post(
    ROUTES.AUTH.VERIFY_RESET_OTP,
    limiters.verifyResetOtpByIp,
    validate(verifyResetOtpSchema),
    authController.verifyResetOtp.bind(authController),
  );

  router.post(
    ROUTES.AUTH.RESET_PASSWORD,
    limiters.resetPasswordByIp,
    validate(resetPasswordSchema),
    authController.resetPassword.bind(authController),
  );

  return router;
}
