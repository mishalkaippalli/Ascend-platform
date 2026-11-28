import type { ClientSession, Types } from 'mongoose';

import type { IBaseRepository } from '../IBaseRepository';

import type {
  IStorageCleanupTask,
  StorageCleanupTaskDocument,
} from '../../../models/storage/storage-cleanup-task.model';

export type ICreateStorageCleanupTask = Pick<
  IStorageCleanupTask,
  'bookId' | 'key' | 'reason'
> &
  Partial<Pick<IStorageCleanupTask, 'chapterNumber'>>;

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