import { ROUTES } from '../constants/routes';

import { Router } from 'express';

import {
  categoryController,
} from '../config/dependencies';

const router = Router();

router.get(
  ROUTES.CATEGORIES.ROOT,
  categoryController.getActiveCategories.bind(categoryController),
);


export default router;
