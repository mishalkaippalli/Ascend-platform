import { ROUTES } from './constants/routes';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';

import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes'
import bookChapterRoutes from './routes/book-chapter.routes';
import publisherRoutes from './routes/publisher.routes';
import bookRoutes from './routes/book.routes';
import categoryRoutes from './routes/category.routes';
import { errorMiddleware } from './middlewares/error.middleware';
import adminRoutes from './routes/admin.routes'
import authorRoutes from './routes/author.routes';

const app = express();

// Middlewares
app.use(
  cors({
    origin: 'http://localhost:5173',
    credentials: true,
  }),
);

app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

// Public and resource routes
app.use(ROUTES.AUTH.BASE, authRoutes);
app.use(ROUTES.BOOKS.BASE, bookRoutes);
app.use(ROUTES.BOOKS.BASE, bookChapterRoutes);
app.use(ROUTES.CATEGORIES.BASE, categoryRoutes);
app.use(ROUTES.USERS.BASE, userRoutes);
app.use(ROUTES.PUBLISHERS.BASE, publisherRoutes);
app.use(ROUTES.AUTHORS.BASE, authorRoutes);

// Admin routes
app.use(ROUTES.ADMIN.BASE, adminRoutes);

// Error handling middleware (must be last)
app.use(errorMiddleware);

export default app;