import type { Types } from 'mongoose';
import type { ChapterMediaType } from '../../dtos/book-chapter.dto';

export interface IChapterReadingPositionRepository {
  findMediaSeconds(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
    mediaType: ChapterMediaType,
  ): Promise<number | null>;

  saveMediaSeconds(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterId: Types.ObjectId,
    mediaType: ChapterMediaType,
    seconds: number,
  ): Promise<void>;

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
