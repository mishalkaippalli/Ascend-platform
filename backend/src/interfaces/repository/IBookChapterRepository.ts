import type { ClientSession, Types } from 'mongoose';

import type { IBaseRepository } from './IBaseRepository';

import type {
  BookChapterDocument,
  IBookChapter,
} from '../../models/book/book-chapter.model';

export type BookChapterOverviewRecord = Pick<
  IBookChapter,
  'chapterNumber' | 'title' | 'summary'
> & { formats: { text: boolean; audio: boolean; video: boolean } };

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

  findIdsAndNumbersByBookId(
    bookId: Types.ObjectId,
  ): Promise<{ _id: Types.ObjectId; chapterNumber: number }[]>;

  findOverviewByBookId(
    bookId: Types.ObjectId,
  ): Promise<BookChapterOverviewRecord[]>;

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
