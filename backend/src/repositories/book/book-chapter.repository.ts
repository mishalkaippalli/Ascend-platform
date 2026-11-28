import type { ClientSession, Types } from 'mongoose';

import type { IBookChapterRepository } from '../../interfaces/repository/IBookChapterRepository';

import {
  BookChapter,
} from '../../models/book/book-chapter.model';

import type {
  BookChapterDocument,
  IBookChapter,
} from '../../models/book/book-chapter.model';

import { BaseRepository } from '../base.repository';

export class BookChapterRepository
  extends BaseRepository<
    IBookChapter,
    Partial<IBookChapter>,
    Partial<IBookChapter>
  >
  implements IBookChapterRepository
{
  constructor() {
    super(BookChapter);
  }

  async create(
    data: Partial<IBookChapter>,
    session?: ClientSession,
  ): Promise<BookChapterDocument> {
    return session ? new BookChapter(data).save({ session }) : super.create(data);
  }

  async findByBookId(
    bookId: Types.ObjectId,
    session?: ClientSession,
  ): Promise<BookChapterDocument[]> {
    const query = BookChapter.find({ bookId }).sort({ chapterNumber: 1 });
    if (session) {
      query.session(session);
    }
    return query.exec();
  }

  async deleteByBookId(
    bookId: Types.ObjectId,
    session: ClientSession,
  ): Promise<number> {
    const result = await BookChapter.deleteMany({ bookId }, { session }).exec();
    return result.deletedCount;
  }

  async findByBookIdAndChapterNumber(
    bookId: Types.ObjectId,
    chapterNumber: number,
    session?: ClientSession,
  ): Promise<BookChapterDocument | null> {
    const query = BookChapter.findOne({
      bookId,
      chapterNumber,
    });

    if (session) {
      query.session(session);
    }

    return query.exec();
  }

  async deleteByBookIdAndChapterNumber(
    bookId: Types.ObjectId,
    chapterNumber: number,
    session: ClientSession,
  ): Promise<BookChapterDocument | null> {
    return BookChapter.findOneAndDelete(
      {
        bookId,
        chapterNumber,
      },
      {
        session,
      },
    ).exec();
  }
}
