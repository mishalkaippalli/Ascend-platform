import { BOOK_CHAPTER_MESSAGES } from '../../constants/messages';
import { HydratedDocument, Schema, model, Types } from 'mongoose';

import {
  StorageCleanupReason,
  StorageCleanupStatus,
} from '../../types/storage.types';

export interface IStorageCleanupTask {
  bookId?: Types.ObjectId;
  publisherId?: Types.ObjectId;
  userId?: Types.ObjectId;
  chapterNumber?: number;

  key: string;
  reason: StorageCleanupReason;

  status: StorageCleanupStatus;

  attempts: number;
  nextAttemptAt: Date;

  lockedAt?: Date;
  lockToken?: string;
  lastAttemptAt?: Date;
  lastError?: string;
  completedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

const storageCleanupTaskSchema = new Schema<IStorageCleanupTask>(
  {
    bookId: {
      type: Schema.Types.ObjectId,
      ref: 'Book',
      required: function (this: IStorageCleanupTask) {
        return !this.publisherId && !this.userId;
      },
    },

    publisherId: {
      type: Schema.Types.ObjectId,
      ref: 'Publisher',
      required: function (this: IStorageCleanupTask) {
        return !this.bookId && !this.userId;
      },
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },

    chapterNumber: {
      type: Number,
      min: 1,
      validate: {
        validator: (value: number | undefined) =>
          value === undefined || Number.isInteger(value),
        message: BOOK_CHAPTER_MESSAGES.NUMBER_MUST_BE_POSITIVE_INTEGER,
      },
    },

    key: {
      type: String,
      required: true,
      trim: true,
    },

    reason: {
      type: String,
      enum: Object.values(StorageCleanupReason),
      required: true,
    },

    status: {
      type: String,
      enum: Object.values(StorageCleanupStatus),
      default: StorageCleanupStatus.PENDING,
      required: true,
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Attempts must be a non-negative integer.',
      },
    },

    nextAttemptAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    lockedAt: Date,
    lastAttemptAt: Date,

    lockToken: {
    type: String,
    trim: true,
    },

    lastError: {
      type: String,
      trim: true,
    },

    completedAt: Date,
  },
  {
    timestamps: true,
  },
);

// Efficiently retrieve cleanup tasks that are ready for processing.
storageCleanupTaskSchema.index({
  status: 1,
  nextAttemptAt: 1,
});

// Recover tasks whose processing worker stopped unexpectedly.
storageCleanupTaskSchema.index({
  status: 1,
  lockedAt: 1,
});

// Find cleanup tasks associated with a book.
storageCleanupTaskSchema.index({
  bookId: 1,
  createdAt: -1,
});

export type StorageCleanupTaskDocument =
  HydratedDocument<IStorageCleanupTask>;

export const StorageCleanupTask = model<IStorageCleanupTask>(
  'StorageCleanupTask',
  storageCleanupTaskSchema,
);
