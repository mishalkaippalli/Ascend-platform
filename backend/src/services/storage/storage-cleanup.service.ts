import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';

import { logger } from '../../config/logger';

import type {
  IStorageService,
  IStorageDeleteResult,
} from '../../interfaces/service/storage/IStorageService';

import type {
  IStorageCleanupService,
} from '../../interfaces/service/storage/IStorageCleanupService';

import type {
  IStorageCleanupTaskRepository,
  IStorageCleanupRetryUpdate,
  IStorageCleanupFailureUpdate,
} from '../../interfaces/repository/storage/IStorageCleanupTaskRepository';

import type {
  StorageCleanupTaskDocument,
} from '../../models/storage/storage-cleanup-task.model';

const DEFAULT_BATCH_SIZE = 500;
const MAX_BATCH_SIZE = 1000;

const MAX_RETRY_ATTEMPTS = 5;

const LOCK_DURATION_MS = 10 * 60 * 1000;

const INITIAL_RETRY_DELAY_MS = 30 * 1000;
const MAX_RETRY_DELAY_MS = 60 * 60 * 1000;

const MAX_ERROR_LENGTH = 1000;

export class StorageCleanupService implements IStorageCleanupService {
  constructor(
    private readonly _storageCleanupTaskRepository: IStorageCleanupTaskRepository,
    private readonly _storageService: IStorageService,
  ) {}

  async processBatch(
    batchSize: number = DEFAULT_BATCH_SIZE,
  ): Promise<number> {
    if (
      !Number.isInteger(batchSize) ||
      batchSize < 1 ||
      batchSize > MAX_BATCH_SIZE
    ) {
      throw new RangeError(
        `Batch size must be between 1 and ${MAX_BATCH_SIZE}.`,
      );
    }

    const now = new Date();

    const staleLockBefore = new Date(
      now.getTime() - LOCK_DURATION_MS,
    );

    // Generate a unique token for this batch.
    const lockToken = randomUUID();

    // Claim eligible cleanup tasks from MongoDB.
    const tasks =
      await this._storageCleanupTaskRepository.claimReadyTasks(
        batchSize,
        now,
        staleLockBefore,
        lockToken,
      );

    if (tasks.length === 0) {
      return 0;
    }

    // Separate tasks that have exhausted their retry attempts.
    const exhaustedTasks = tasks.filter(
      (task) => task.attempts > MAX_RETRY_ATTEMPTS,
    );

    const processableTasks = tasks.filter(
      (task) => task.attempts <= MAX_RETRY_ATTEMPTS,
    );

    const completedTaskIds: Types.ObjectId[] = [];

    const retryUpdates: IStorageCleanupRetryUpdate[] = [];

    const failedUpdates: IStorageCleanupFailureUpdate[] =
      exhaustedTasks.map((task) => ({
        taskId: task._id,
        lastError: `Cleanup task exceeded ${MAX_RETRY_ATTEMPTS} processing attempts.`,
      }));

    // If all claimed tasks have exhausted their attempts,
    // mark them failed without sending an S3 request.
    if (processableTasks.length === 0) {
      await this.persistStatusUpdates(
        completedTaskIds,
        retryUpdates,
        failedUpdates,
        lockToken,
      );

      return tasks.length;
    }

    /*
     * Group tasks by S3 key.
     *
     * This also handles duplicate cleanup tasks
     * that happen to reference the same object.
     */
    const tasksByKey = new Map<
      string,
      StorageCleanupTaskDocument[]
    >();

    for (const task of processableTasks) {
      const existingTasks = tasksByKey.get(task.key) ?? [];

      existingTasks.push(task);

      tasksByKey.set(task.key, existingTasks);
    }

    const keys = [...tasksByKey.keys()];

    let result: IStorageDeleteResult;

    try {
      // Send all unique keys in one S3 bulk-delete request.
      result = await this._storageService.deleteObjects(keys);
    } catch (error) {
      /*
       * Request-level failure:
       * We don't know which objects were deleted.
       * Schedule every processable task for retry.
       */
      const message = this.getErrorMessage(error);

      for (const task of processableTasks) {
        this.addFailure(
          task,
          message,
          retryUpdates,
          failedUpdates,
        );
      }

      await this.persistStatusUpdates(
        completedTaskIds,
        retryUpdates,
        failedUpdates,
        lockToken,
      );

      return tasks.length;
    }

    const deletedKeys = new Set(result.deletedKeys);

    const errorsByKey = new Map(
      result.errors.map((item) => [item.key, item]),
    );

    // Reconcile each S3 result with its MongoDB cleanup tasks.
    for (const [key, keyTasks] of tasksByKey) {
      const s3Error = errorsByKey.get(key);

      if (s3Error) {
        const errorMessage =
          `${s3Error.code}: ${s3Error.message}`;

        for (const task of keyTasks) {
          this.addFailure(
            task,
            errorMessage,
            retryUpdates,
            failedUpdates,
          );
        }

        continue;
      }

      if (deletedKeys.has(key)) {
        for (const task of keyTasks) {
          completedTaskIds.push(task._id);
        }

        continue;
      }

      /*
       * The key wasn't present in either response array.
       * Treat its result as unknown, not as success.
       */
      for (const task of keyTasks) {
        this.addFailure(
          task,
          'S3 did not return a deletion result for this object.',
          retryUpdates,
          failedUpdates,
        );
      }
    }

    // Persist the final results in MongoDB.
    await this.persistStatusUpdates(
      completedTaskIds,
      retryUpdates,
      failedUpdates,
      lockToken,
    );

    logger.info(
      {
        claimed: tasks.length,
        deleted: completedTaskIds.length,
        retryScheduled: retryUpdates.length,
        permanentlyFailed: failedUpdates.length,
      },
      'S3 cleanup batch processed.',
    );

    return tasks.length;
  }

  private addFailure(
    task: StorageCleanupTaskDocument,
    errorMessage: string,
    retryUpdates: IStorageCleanupRetryUpdate[],
    failedUpdates: IStorageCleanupFailureUpdate[],
  ): void {
    const lastError = errorMessage.slice(0, MAX_ERROR_LENGTH);

    // Permanently fail tasks that reached the retry limit.
    if (task.attempts >= MAX_RETRY_ATTEMPTS) {
      failedUpdates.push({
        taskId: task._id,
        lastError,
      });

      return;
    }

    const retryDelay = this.calculateRetryDelay(task.attempts);

    retryUpdates.push({
      taskId: task._id,
      nextAttemptAt: new Date(Date.now() + retryDelay),
      lastError,
    });
  }

  private calculateRetryDelay(attempt: number): number {
    const exponentialDelay = Math.min(
      INITIAL_RETRY_DELAY_MS * Math.pow(2, attempt - 1),
      MAX_RETRY_DELAY_MS,
    );

    // Add jitter to avoid simultaneous retries.
    const minimumDelay = Math.floor(exponentialDelay / 2);

    return (
      minimumDelay +
      Math.floor(
        Math.random() * (exponentialDelay - minimumDelay + 1),
      )
    );
  }

  private getErrorMessage(error: unknown): string {
    const message =
      error instanceof Error ? error.message : String(error);

    return message.slice(0, MAX_ERROR_LENGTH);
  }

  private async persistStatusUpdates(
    completedTaskIds: Types.ObjectId[],
    retryUpdates: IStorageCleanupRetryUpdate[],
    failedUpdates: IStorageCleanupFailureUpdate[],
    lockToken: string,
  ): Promise<void> {
    /*
     * These operations update separate groups of tasks,
     * so they can execute concurrently.
     */
    const results = await Promise.allSettled([
      this._storageCleanupTaskRepository.markManyCompleted(
        completedTaskIds,
        lockToken,
        new Date(),
      ),

      this._storageCleanupTaskRepository.scheduleManyRetry(
        retryUpdates,
        lockToken,
      ),

      this._storageCleanupTaskRepository.markManyFailed(
        failedUpdates,
        lockToken,
      ),
    ]);

    const operationNames = [
      'completed',
      'retry',
      'failed',
    ];

    const expectedCounts = [
      completedTaskIds.length,
      retryUpdates.length,
      failedUpdates.length,
    ];

    let hasUpdateError = false;

    results.forEach((result, index) => {
      const operation = operationNames[index];
      const expected = expectedCounts[index];

      if (result.status === 'rejected') {
        hasUpdateError = true;

        logger.error(
          {
            err: result.reason,
            operation,
          },
          'Failed to update cleanup task statuses.',
        );

        return;
      }

      if (result.value !== expected) {
        logger.warn(
          {
            operation,
            expected,
            modified: result.value,
          },
          'Some cleanup tasks were not updated. They may have lost batch ownership.',
        );
      }
    });

    if (hasUpdateError) {
      throw new Error(
        'One or more cleanup task status updates failed.',
      );
    }
  }
}