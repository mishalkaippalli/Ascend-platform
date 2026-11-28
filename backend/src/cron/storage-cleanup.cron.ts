import cron, { type ScheduledTask } from 'node-cron';

import { logger } from '../config/logger';

import type {
  IStorageCleanupService,
} from '../interfaces/service/storage/IStorageCleanupService';

const CRON_EXPRESSION = '* * * * *';

const BATCH_SIZE = 500;
const MAX_BATCHES_PER_RUN = 5;

export class StorageCleanupCron {
  private _scheduledTask: ScheduledTask | null = null;

  private _activeRun: Promise<void> | null = null;

  private _isStopping = false;

  constructor(
    private readonly _storageCleanupService: IStorageCleanupService,
  ) {}

  start(): void {
    if (this._scheduledTask) {
      return;
    }

    this._isStopping = false;

    this._scheduledTask = cron.schedule(
      CRON_EXPRESSION,
      async () => {
        await this.runCleanup();
      },
      {
        name: 'storage-cleanup',
        timezone: 'UTC',
        noOverlap: true,
      },
    );

    logger.info(
      'Storage cleanup cron scheduled to run every minute.',
    );

    // Process existing cleanup tasks immediately on startup.
    void this.runCleanup();
  }

  async stop(): Promise<void> {
    this._isStopping = true;

    if (this._scheduledTask) {
      await this._scheduledTask.stop();
      this._scheduledTask = null;
    }

    // Allow the currently running cleanup operation to finish.
    if (this._activeRun) {
      await this._activeRun;
    }

    logger.info('Storage cleanup cron stopped.');
  }

  private runCleanup(): Promise<void> {
    if (this._isStopping) {
      return Promise.resolve();
    }

    // Prevent startup execution and scheduled execution from overlapping.
    if (this._activeRun) {
      return this._activeRun;
    }

    this._activeRun = this.processBatches().catch((error: unknown) => {
      logger.error(
        { err: error },
        'Storage cleanup cron execution failed.',
      );
    });

    const activeRun = this._activeRun;

    void activeRun.finally(() => {
      if (this._activeRun === activeRun) {
        this._activeRun = null;
      }
    });

    return activeRun;
  }

  private async processBatches(): Promise<void> {
    let totalProcessed = 0;

    for (
      let batchNumber = 1;
      batchNumber <= MAX_BATCHES_PER_RUN;
      batchNumber++
    ) {
      if (this._isStopping) {
        break;
      }

      const processed =
        await this._storageCleanupService.processBatch(BATCH_SIZE);

      if (processed === 0) {
        break;
      }

      totalProcessed += processed;

      logger.info(
        {
          batchNumber,
          processed,
        },
        'Storage cleanup batch completed.',
      );
    }

    if (totalProcessed > 0) {
      logger.info(
        { totalProcessed },
        'Storage cleanup cron execution completed.',
      );
    }
  }
}