import 'dotenv/config';

import mongoose from 'mongoose';

import app from './app';

import { connectDB } from './config/database';
import { connectRedis, redisClient } from './config/redis';

import { logger } from './config/logger';
import { s3Client } from './config/s3';

import { storageCleanupCron } from './config/dependencies';

const PORT = process.env.PORT || 4000;

const startServer = async (): Promise<void> => {
  await connectDB();
  await connectRedis();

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

// import 'dotenv/config';

// import app from './app';
// import { connectDB } from './config/database';
// import { connectRedis } from './config/redis';
// import { logger } from './config/logger';


// const PORT = process.env.PORT || 4000;

// const startServer = async (): Promise<void> => {
//   await connectDB();
//   await connectRedis();

//   app.listen(PORT, () => {
//     logger.info({ port: PORT }, 'Server running');
//   });
// };

// startServer();
