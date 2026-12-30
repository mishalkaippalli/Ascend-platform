import type { Types } from 'mongoose';

export interface IChapterReadingPositionRepository {
  findTextParagraphIndex(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
  ): Promise<number | null>;

  saveTextParagraphIndex(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
    paragraphIndex: number,
  ): Promise<void>;
}
