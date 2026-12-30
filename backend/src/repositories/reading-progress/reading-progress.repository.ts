import { mongo, type Types } from 'mongoose';

import type { IReadingProgressRepository } from '../../interfaces/repository/IReadingProgressRepository';
import { ReadingProgress } from '../../models/reading-progress/reading-progress.model';

export class ReadingProgressRepository implements IReadingProgressRepository {
  async findLastOpenedChapterId(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<Types.ObjectId | null> {
    const progress = await ReadingProgress.findOne({ userId, bookId })
      .select({ _id: 0, lastOpenedChapterId: 1 })
      .lean()
      .exec();

    return progress?.lastOpenedChapterId ?? null;
  }

  async saveLastOpenedChapterId(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
  ): Promise<void> {
    const filter = { userId, bookId };
    const update = { $set: { lastOpenedChapterId: chapterId } };

    try {
      await ReadingProgress.updateOne(filter, update, { upsert: true }).exec();
    } catch (error) {
      if (
        error instanceof mongo.MongoServerError &&
        error.code === 11000 &&
        error.keyPattern?.userId === 1 &&
        error.keyPattern?.bookId === 1
      ) {
        await ReadingProgress.updateOne(filter, update).exec();
        return;
      }
      throw error;
    }
  }

  async findCompletedChapterIds(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<Types.ObjectId[]> {
    const progress = await ReadingProgress.findOne({ userId, bookId })
      .select({ _id: 0, completedChapterIds: 1 })
      .lean()
      .exec();

    return progress?.completedChapterIds ?? [];
  }

  async markChapterComplete(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
  ): Promise<Types.ObjectId[]> {
    const updateProgress = (upsert: boolean) =>
      ReadingProgress.findOneAndUpdate(
        { userId, bookId },
        { $addToSet: { completedChapterIds: chapterId } },
        {
          upsert,
          returnDocument: 'after',
          projection: { _id: 0, completedChapterIds: 1 },
        },
      )
        .orFail()
        .lean()
        .exec();

    try {
      const progress = await updateProgress(true);
      return progress.completedChapterIds;
    } catch (error) {
      if (
        error instanceof mongo.MongoServerError &&
        error.code === 11000 &&
        error.keyPattern?.userId === 1 &&
        error.keyPattern?.bookId === 1
      ) {
        const progress = await updateProgress(false);
        return progress.completedChapterIds;
      }
      throw error;
    }
  }

  async unmarkChapterComplete(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
  ): Promise<Types.ObjectId[]> {
    const progress = await ReadingProgress.findOneAndUpdate(
      { userId, bookId },
      { $pull: { completedChapterIds: chapterId } },
      {
        returnDocument: 'after',
        projection: { _id: 0, completedChapterIds: 1 },
      },
    )
      .lean()
      .exec();

    return progress?.completedChapterIds ?? [];
  }
}
