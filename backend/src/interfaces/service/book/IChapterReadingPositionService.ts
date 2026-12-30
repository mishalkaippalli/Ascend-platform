import type { Types } from 'mongoose';

import type { ChapterMediaType } from '../../../dtos/book-chapter.dto';
import type {
  IChapterMediaPositionDTO,
  IChapterTextPositionDTO,
} from '../../../dtos/chapter-reading-position.dto';

export interface IChapterReadingPositionService {
  getMediaPosition(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    mediaType: ChapterMediaType,
  ): Promise<IChapterMediaPositionDTO>;

  saveMediaPosition(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    mediaType: ChapterMediaType,
    seconds: number,
  ): Promise<void>;

  getTextPosition(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IChapterTextPositionDTO>;

  saveTextPosition(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    paragraphIndex: number,
    characterOffset?: number,
  ): Promise<void>;
}
