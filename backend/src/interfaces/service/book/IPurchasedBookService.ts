import type { Types } from 'mongoose';
import type { IBookChapterDetailsDTO } from '../../../dtos/book-chapter.dto';
import type { IPurchasedBookOverviewDTO } from '../../../dtos/purchased-book.dto';

export interface IPurchasedBookService {
  getPurchasedBookOverview(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<IPurchasedBookOverviewDTO>;

  getPurchasedBookChapter(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IBookChapterDetailsDTO>;
}
