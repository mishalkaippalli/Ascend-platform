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

  async findByBookId(
    bookId: Types.ObjectId,
  ): Promise<BookChapterDocument[]> {
    return BookChapter.find({ bookId })
      .sort({ chapterNumber: 1 })
      .exec();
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