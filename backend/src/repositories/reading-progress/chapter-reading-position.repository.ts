import { mongo, type Types } from 'mongoose';

import type { ChapterMediaType } from '../../dtos/book-chapter.dto';
import type { IChapterReadingPositionRepository } from '../../interfaces/repository/IChapterReadingPositionRepository';
import { ChapterReadingPosition } from '../../models/reading-progress/chapter-reading-position.model';

export class ChapterReadingPositionRepository implements IChapterReadingPositionRepository {
  async findMediaSeconds(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
    mediaType: ChapterMediaType,
  ): Promise<number | null> {
    const field = mediaType === 'audio' ? 'audioSeconds' : 'videoSeconds';
    const position = await ChapterReadingPosition.findOne({
      userId,
      bookId,
      chapterId,
    })
      .select({ _id: 0, [field]: 1 })
      .lean()
      .exec();

    return position?.[field] ?? null;
  }

  async saveMediaSeconds(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
    mediaType: ChapterMediaType,
    seconds: number,
  ): Promise<void> {
    const field = mediaType === 'audio' ? 'audioSeconds' : 'videoSeconds';
    const filter = { userId, bookId, chapterId };
    const update = { $set: { [field]: seconds } };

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

  async findTextParagraphIndex(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
  ): Promise<{ paragraphIndex: number; characterOffset: number } | null> {
    const position = await ChapterReadingPosition.findOne({
      userId,
      bookId,
      chapterId,
    })
      .select({ _id: 0, textParagraphIndex: 1, textCharacterOffset: 1 })
      .lean()
      .exec();

    return position?.textParagraphIndex == null
      ? null
      : {
          paragraphIndex: position.textParagraphIndex,
          characterOffset: position.textCharacterOffset ?? 0,
        };
  }

  async saveTextParagraphIndex(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
    paragraphIndex: number,
    characterOffset = 0,
  ): Promise<void> {
    const filter = { userId, bookId, chapterId };
    const update = {
      $set: {
        textParagraphIndex: paragraphIndex,
        textCharacterOffset: characterOffset,
      },
    };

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
