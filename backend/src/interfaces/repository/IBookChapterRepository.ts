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
  create(
    data: Partial<IBookChapter>,
    session?: ClientSession,
  ): Promise<BookChapterDocument>;

  findByBookId(
    bookId: Types.ObjectId,
    session?: ClientSession,
  ): Promise<BookChapterDocument[]>;

  deleteByBookId(
    bookId: Types.ObjectId,
    session: ClientSession,
  ): Promise<number>;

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
