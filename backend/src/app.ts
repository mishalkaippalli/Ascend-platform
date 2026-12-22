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
import wishlistRoutes from './routes/wishlist.routes';
import cartRoutes from './routes/cart.routes';
import orderRoutes from './routes/order.routes';
import paymentWebhookRoutes from './routes/payment-webhook.routes';

export function createApp(authRouter: Router, publisherRouter: Router) {
  const app = express();

  function mountRouter(basePath: string, router: Router) {
    app.use(
      basePath,
      (_req, res, next) => {
        // Keep the router prefix available to the global error handler.
        res.locals.routeBasePath = basePath;
        next();
      },
      router,
    );
  }

  // Middlewares
  app.use(
    cors({
      origin: 'http://localhost:5173',
      credentials: true,
      exposedHeaders: ['Retry-After'],
    }),
  );

  mountRouter(ROUTES.WEBHOOKS.BASE, paymentWebhookRoutes);
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());

  // Public and resource routes
  mountRouter(ROUTES.AUTH.BASE, authRouter);
  mountRouter(ROUTES.BOOKS.BASE, bookRoutes);
  mountRouter(ROUTES.BOOKS.BASE, bookChapterRoutes);
  mountRouter(ROUTES.CATEGORIES.BASE, categoryRoutes);
  mountRouter(ROUTES.USERS.BASE, userRoutes);
  mountRouter(ROUTES.WISHLIST.BASE, wishlistRoutes);
  mountRouter(ROUTES.CART.BASE, cartRoutes);
  mountRouter(ROUTES.ORDERS.BASE, orderRoutes);
  mountRouter(ROUTES.PUBLISHERS.BASE, publisherRouter);
  mountRouter(ROUTES.AUTHORS.BASE, authorRoutes);

  // Admin routes
  mountRouter(ROUTES.ADMIN.BASE, adminRoutes);

  // Error handling middleware (must be last)
  app.use(errorMiddleware);

  return app;
}
