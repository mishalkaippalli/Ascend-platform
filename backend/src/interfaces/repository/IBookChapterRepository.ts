import type { ClientSession, Types } from 'mongoose';

import type { IBaseRepository } from './IBaseRepository';

import type {
  BookChapterDocument,
  IBookChapter,
} from '../../models/book/book-chapter.model';

export interface IBookChapterRepository
  extends IBaseRepository<
    IBookChapter,
    Partial<IBookChapter>,
    Partial<IBookChapter>
  >
{
  findByBookId(
    bookId: Types.ObjectId,
  ): Promise<BookChapterDocument[]>;

  findByBookIdAndChapterNumber(
    bookId: Types.ObjectId,
    chapterNumber: number,
    session?: ClientSession,
  ): Promise<BookChapterDocument | null>;

  deleteByBookIdAndChapterNumber(
    bookId: Types.ObjectId,
    chapterNumber: number,
    session: ClientSession,
  ): Promise<BookChapterDocument | null>;
}