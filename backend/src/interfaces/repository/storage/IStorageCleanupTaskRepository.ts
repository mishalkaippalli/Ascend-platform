import type { ClientSession, Types } from 'mongoose';

import type { IBaseRepository } from '../IBaseRepository';
import type { StorageCleanupReason } from '../../../types/storage.types';

import type {
  IStorageCleanupTask,
  StorageCleanupTaskDocument,
} from '../../../models/storage/storage-cleanup-task.model';

export type ICreateStorageCleanupTask = Pick<IStorageCleanupTask, 'key'> & (
  | {
      bookId: Types.ObjectId;
      chapterNumber?: number;
      reason: StorageCleanupReason;
    }
  | {
      userId: Types.ObjectId;
      reason: StorageCleanupReason.USER_PHOTO_REPLACED;
    }
  | {
      publisherId: Types.ObjectId;
      reason:
        | StorageCleanupReason.PUBLISHER_DOCUMENT_REPLACED
        | StorageCleanupReason.PUBLISHER_PHOTO_REMOVED;
    }
);

export interface IStorageCleanupRetryUpdate {
  taskId: Types.ObjectId;
  nextAttemptAt: Date;
  lastError: string;
}

export interface IStorageCleanupFailureUpdate {
  taskId: Types.ObjectId;
  lastError: string;
}

export interface IStorageCleanupTaskRepository
  extends IBaseRepository<
    IStorageCleanupTask,
    Partial<IStorageCleanupTask>,
    Partial<IStorageCleanupTask>
  >
{
  createMany(
    tasks: ICreateStorageCleanupTask[],
    session: ClientSession,
  ): Promise<StorageCleanupTaskDocument[]>;

  cancelStagedUpload(
    taskId: Types.ObjectId,
    session: ClientSession,
  ): Promise<boolean>;

  claimReadyTasks(
    limit: number,
    now: Date,
    staleLockBefore: Date,
    lockToken: string,
  ): Promise<StorageCleanupTaskDocument[]>;

  markManyCompleted(
    taskIds: Types.ObjectId[],
    lockToken: string,
    completedAt: Date,
  ): Promise<number>;

  scheduleManyRetry(
    updates: IStorageCleanupRetryUpdate[],
    lockToken: string,
  ): Promise<number>;

  markManyFailed(
    updates: IStorageCleanupFailureUpdate[],
    lockToken: string,
  ): Promise<number>;
}
