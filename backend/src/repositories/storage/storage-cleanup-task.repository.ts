import type { ClientSession, Types } from 'mongoose';

import type {
  IStorageCleanupTaskRepository,
  IStorageCleanupFailureUpdate,
  IStorageCleanupRetryUpdate,
  ICreateStorageCleanupTask,
} from '../../interfaces/repository/storage/IStorageCleanupTaskRepository';

import {
  StorageCleanupTask,
} from '../../models/storage/storage-cleanup-task.model';

import type {
  StorageCleanupTaskDocument,
  IStorageCleanupTask,
} from '../../models/storage/storage-cleanup-task.model';

import { StorageCleanupReason, StorageCleanupStatus } from '../../types/storage.types';

import { BaseRepository } from '../base.repository';

const MAX_BATCH_SIZE = 1000;

export class StorageCleanupTaskRepository
  extends BaseRepository<
    IStorageCleanupTask,
    Partial<IStorageCleanupTask>,
    Partial<IStorageCleanupTask>
  >
  implements IStorageCleanupTaskRepository
{
  constructor() {
    super(StorageCleanupTask);
  }

  async createMany(
    tasks: ICreateStorageCleanupTask[],
    session: ClientSession,
  ): Promise<StorageCleanupTaskDocument[]> {
    if (tasks.length === 0) {
      return [];
    }

    return StorageCleanupTask.insertMany(tasks, {
      session,
      ordered: true,
    });
  }

  async cancelStagedUpload(
    taskId: Types.ObjectId,
    session: ClientSession,
  ): Promise<boolean> {
    const result = await StorageCleanupTask.deleteOne({
      _id: taskId,
      reason: {
        $in: [
          StorageCleanupReason.PUBLISHER_DOCUMENT_ABANDONED,
          StorageCleanupReason.PUBLISHER_PHOTO_ABANDONED,
          StorageCleanupReason.USER_PHOTO_ABANDONED,
        ],
      },
      status: StorageCleanupStatus.PENDING,
      nextAttemptAt: { $gt: new Date() },
    }, { session });

    return result.deletedCount === 1;
  }

  // ==========================================
  // Batch task claiming
  // ==========================================

  async claimReadyTasks(
    limit: number,
    now: Date,
    staleLockBefore: Date,
    lockToken: string,
  ): Promise<StorageCleanupTaskDocument[]> {
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > MAX_BATCH_SIZE
    ) {
      throw new RangeError(
        `Cleanup batch size must be between 1 and ${MAX_BATCH_SIZE}.`,
      );
    }

    // Find eligible cleanup tasks.
    const candidates = await StorageCleanupTask.find({
      $or: [
        {
          status: StorageCleanupStatus.PENDING,
          nextAttemptAt: { $lte: now },
        },
        {
          status: StorageCleanupStatus.PROCESSING,
          lockedAt: { $lte: staleLockBefore },
        },
      ],
    })
      .sort({
        nextAttemptAt: 1,
        createdAt: 1,
      })
      .limit(limit)
      .select({ _id: 1 })
      .exec();

    const candidateIds = candidates.map((task) => task._id);

    if (candidateIds.length === 0) {
      return [];
    }

    // Atomically claim tasks that are still eligible.
    await StorageCleanupTask.updateMany(
      {
        _id: { $in: candidateIds },
        $or: [
          {
            status: StorageCleanupStatus.PENDING,
            nextAttemptAt: { $lte: now },
          },
          {
            status: StorageCleanupStatus.PROCESSING,
            lockedAt: { $lte: staleLockBefore },
          },
        ],
      },
      {
        $set: {
          status: StorageCleanupStatus.PROCESSING,
          lockedAt: now,
          lockToken,
          lastAttemptAt: now,
        },
        $inc: {
          attempts: 1,
        },
      },
      {
        runValidators: true,
      },
    ).exec();

    // Return only the tasks claimed by this execution.
    return StorageCleanupTask.find({
      _id: { $in: candidateIds },
      status: StorageCleanupStatus.PROCESSING,
      lockToken,
    })
      .sort({
        nextAttemptAt: 1,
        createdAt: 1,
      })
      .exec();
  }

  // ==========================================
  // Batch status updates
  // ==========================================

  async markManyCompleted(
    taskIds: Types.ObjectId[],
    lockToken: string,
    completedAt: Date,
  ): Promise<number> {
    if (taskIds.length === 0) {
      return 0;
    }

    const result = await StorageCleanupTask.updateMany(
      {
        _id: { $in: taskIds },
        status: StorageCleanupStatus.PROCESSING,
        lockToken,
      },
      {
        $set: {
          status: StorageCleanupStatus.COMPLETED,
          completedAt,
        },
        $unset: {
          lockedAt: 1,
          lockToken: 1,
          lastError: 1,
        },
      },
      {
        runValidators: true,
      },
    ).exec();

    return result.modifiedCount;
  }

  async scheduleManyRetry(
    updates: IStorageCleanupRetryUpdate[],
    lockToken: string,
  ): Promise<number> {
    if (updates.length === 0) {
      return 0;
    }

    const result = await StorageCleanupTask.bulkWrite(
      updates.map((item) => ({
        updateOne: {
          filter: {
            _id: item.taskId,
            status: StorageCleanupStatus.PROCESSING,
            lockToken,
          },
          update: {
            $set: {
              status: StorageCleanupStatus.PENDING,
              nextAttemptAt: item.nextAttemptAt,
              lastError: item.lastError,
            },
            $unset: {
              lockedAt: 1,
              lockToken: 1,
            },
          },
        },
      })),
      {
        ordered: false,
      },
    );

    return result.modifiedCount;
  }

  async markManyFailed(
    updates: IStorageCleanupFailureUpdate[],
    lockToken: string,
  ): Promise<number> {
    if (updates.length === 0) {
      return 0;
    }

    const result = await StorageCleanupTask.bulkWrite(
      updates.map((item) => ({
        updateOne: {
          filter: {
            _id: item.taskId,
            status: StorageCleanupStatus.PROCESSING,
            lockToken,
          },
          update: {
            $set: {
              status: StorageCleanupStatus.FAILED,
              lastError: item.lastError,
            },
            $unset: {
              lockedAt: 1,
              lockToken: 1,
            },
          },
        },
      })),
      {
        ordered: false,
      },
    );

    return result.modifiedCount;
  }
}
