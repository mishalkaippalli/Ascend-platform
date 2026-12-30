import { mongo, type Types } from 'mongoose';

import type { IChapterReadingPositionRepository } from '../../interfaces/repository/IChapterReadingPositionRepository';
import { ChapterReadingPosition } from '../../models/reading-progress/chapter-reading-position.model';

export class ChapterReadingPositionRepository implements IChapterReadingPositionRepository {
  async findTextParagraphIndex(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
  ): Promise<number | null> {
    const position = await ChapterReadingPosition.findOne({
      userId,
      bookId,
      chapterId,
    })
      .select({ _id: 0, textParagraphIndex: 1 })
      .lean()
      .exec();

    return position?.textParagraphIndex ?? null;
  }

  async saveTextParagraphIndex(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
    paragraphIndex: number,
  ): Promise<void> {
    const filter = { userId, bookId, chapterId };
    const update = { $set: { textParagraphIndex: paragraphIndex } };

    try {
      await ChapterReadingPosition.updateOne(filter, update, {
        upsert: true,
        runValidators: true,
      }).exec();
    } catch (error) {
      if (
        error instanceof mongo.MongoServerError &&
        error.code === 11000 &&
        error.keyPattern?.userId === 1 &&
        error.keyPattern?.bookId === 1 &&
        error.keyPattern?.chapterId === 1
      ) {
        await ChapterReadingPosition.updateOne(filter, update, {
          runValidators: true,
        }).exec();
        return;
      }
      throw error;
    }
  }
}
