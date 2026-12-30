import type { Types } from 'mongoose';

export interface IChapterReadingPositionRepository {
  findTextParagraphIndex(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
  ): Promise<{ paragraphIndex: number; characterOffset: number } | null>;

  saveTextParagraphIndex(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
    paragraphIndex: number,
    characterOffset?: number,
  ): Promise<void>;
}
