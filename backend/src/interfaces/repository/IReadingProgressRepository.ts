import type { Types } from 'mongoose';

export interface IReadingProgressRepository {
  findCompletedChapterIds(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<Types.ObjectId[]>;

  markChapterComplete(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
  ): Promise<Types.ObjectId[]>;

  unmarkChapterComplete(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
  ): Promise<Types.ObjectId[]>;
}
