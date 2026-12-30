import type { Types } from 'mongoose';

import type { IChapterTextPositionDTO } from '../../../dtos/chapter-reading-position.dto';

export interface IChapterReadingPositionService {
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
