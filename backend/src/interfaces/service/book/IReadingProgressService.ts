import type { Types } from 'mongoose';
import type { IReadingProgressDTO } from '../../../dtos/reading-progress.dto';

export interface IReadingProgressService {
  getProgress(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<IReadingProgressDTO>;

  saveLastOpenedChapter(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<void>;

  markChapterComplete(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IReadingProgressDTO>;

  unmarkChapterComplete(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IReadingProgressDTO>;
}
