import { ROUTES } from '../constants/routes';
import { Router } from 'express';

import {
  authenticateMiddleware,
  authorizationMiddleware,
  userController,
} from '../config/dependencies';
import { validate } from '../middlewares/validate.middleware';
import { uploadProfilePhoto } from '../middlewares/profile-photo.middleware';
import { UserRole } from '../types/auth.types';
import { updateUserProfileSchema } from '../validators/user.validator';

const router = Router();

router.get(
  ROUTES.USERS.ME,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  userController.getCurrentUser.bind(userController),
);

router.patch(
  ROUTES.USERS.ME,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  validate(updateUserProfileSchema),
  userController.updateUserProfile.bind(userController),
);

router.get(
  ROUTES.USERS.MY_PHOTO,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  userController.getUserPhoto.bind(userController),
);

router.post(
  ROUTES.USERS.MY_PHOTO,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  authorizationMiddleware.execute(UserRole.USER),
  uploadProfilePhoto,
  userController.uploadUserPhoto.bind(userController),
);

export default router;
