import 'dotenv/config';

import mongoose from 'mongoose';

import { createApp } from './app';

import { connectDB } from './config/database';
import { connectRedis, redisClient } from './config/redis';

import { logger } from './config/logger';
import { s3Client } from './config/s3';

import {
  createLoginRateLimiters,
  createPublisherSignupRateLimiter,
  storageCleanupCron,
} from './config/dependencies';
import { createAuthRouter } from './routes/auth.routes';
import { createPublisherRouter } from './routes/publisher.routes';
import { CartItem } from './models/cart/cart-item.model';
import { WishlistItem } from './models/wishlist/wishlist-item.model';
import { Order } from './models/order/order.model';
import { BookAccess } from './models/book-access/book-access.model';
import { ReadingProgress } from './models/reading-progress/reading-progress.model';
import { ChapterReadingPosition } from './models/reading-progress/chapter-reading-position.model';
import { BookRatingReview } from './models/book/book-rating-review.model';

const PORT = process.env.PORT || 4000;

const startServer = async (): Promise<void> => {
  await connectDB();
  await WishlistItem.init();
  await CartItem.init();
  await Order.init();
  await BookAccess.init();
  await ReadingProgress.init();
  await ChapterReadingPosition.init();
  await BookRatingReview.init();
  await connectRedis();

  const limiters = createLoginRateLimiters();
  const authRouter = createAuthRouter(limiters);
  const publisherSignupLimiter = createPublisherSignupRateLimiter();
  const publisherRouter = createPublisherRouter(publisherSignupLimiter);
  const app = createApp(authRouter, publisherRouter);

  // Start scheduled S3 cleanup after database connection.
  storageCleanupCron.start();

  const server = app.listen(PORT, () => {
    logger.info({ port: PORT }, 'Server running');
  });

  let isShuttingDown = false;

  const shutdown = async (signal: string): Promise<void> => {
    if (isShuttingDown) {
      return;
    }

    isShuttingDown = true;

    logger.info({ signal }, 'Shutdown signal received.');

    try {
      // Stop accepting requests and wait for active requests.
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });

      // Stop future cron runs and finish any active cleanup run.
      await storageCleanupCron.stop();

      // Close application connections.
      if (redisClient.isOpen) {
        await redisClient.quit();
      }

      await mongoose.disconnect();

      s3Client.destroy();

      logger.info('Application shutdown completed.');
    } catch (error) {
      logger.error(
        { err: error },
        'Application shutdown failed.',
      );

      process.exitCode = 1;
    }
  };

  process.once('SIGINT', () => void shutdown('SIGINT'));

  process.once('SIGTERM', () => void shutdown('SIGTERM'));
};

startServer();
