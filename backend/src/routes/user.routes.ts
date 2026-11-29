import { ROUTES } from '../constants/routes';
import { Router } from 'express'

import { userController } from '../config/dependencies'
import { authenticateMiddleware} from '../config/dependencies'

const router = Router()

router.get(
  ROUTES.USERS.ME,
  authenticateMiddleware.execute.bind(authenticateMiddleware),
  userController.getCurrentUser.bind(userController),
)

export default router