import { ROUTES } from './constants/routes';
import express, { type Router } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';

import userRoutes from './routes/user.routes';
import bookChapterRoutes from './routes/book-chapter.routes';
import bookRoutes from './routes/book.routes';
import categoryRoutes from './routes/category.routes';
import { errorMiddleware } from './middlewares/error.middleware';
import adminRoutes from './routes/admin.routes';
import authorRoutes from './routes/author.routes';

export function createApp(authRouter: Router, publisherRouter: Router) {
  const app = express();

  // Middlewares
  app.use(
    cors({
      origin: 'http://localhost:5173',
      credentials: true,
      exposedHeaders: ['Retry-After'],
    }),
  );

  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());

  // Public and resource routes
  app.use(ROUTES.AUTH.BASE, authRouter);
  app.use(ROUTES.BOOKS.BASE, bookRoutes);
  app.use(ROUTES.BOOKS.BASE, bookChapterRoutes);
  app.use(ROUTES.CATEGORIES.BASE, categoryRoutes);
  app.use(ROUTES.USERS.BASE, userRoutes);
  app.use(ROUTES.PUBLISHERS.BASE, publisherRouter);
  app.use(ROUTES.AUTHORS.BASE, authorRoutes);

  // Admin routes
  app.use(ROUTES.ADMIN.BASE, adminRoutes);

  // Error handling middleware (must be last)
  app.use(errorMiddleware);

  return app;
}
