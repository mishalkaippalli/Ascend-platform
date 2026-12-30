import type { ClientSession, Types } from 'mongoose';

import type {
  BookChapterOverviewRecord,
  IBookChapterRepository,
} from '../../interfaces/repository/IBookChapterRepository';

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

  async findIdsAndNumbersByBookId(
    bookId: Types.ObjectId,
  ): Promise<{ _id: Types.ObjectId; chapterNumber: number }[]> {
    return BookChapter.find({ bookId })
      .select({ _id: 1, chapterNumber: 1 })
      .sort({ chapterNumber: 1 })
      .lean()
      .exec();
  }

  async findOverviewByBookId(
    bookId: Types.ObjectId,
  ): Promise<BookChapterOverviewRecord[]> {
    const hasContent = (field: string) => ({
      $cond: [
        { $eq: [{ $type: field }, 'string'] },
        { $ne: [{ $trim: { input: field } }, ''] },
        false,
      ],
    });

    // Compute availability in MongoDB without returning the content or media keys.
    return BookChapter.aggregate<BookChapterOverviewRecord>([
      { $match: { bookId } },
      { $sort: { chapterNumber: 1 } },
      {
        $project: {
          _id: 0,
          chapterNumber: 1,
          title: 1,
          summary: 1,
          formats: {
            text: hasContent('$readingContent'),
            audio: hasContent('$media.audio.key'),
            video: hasContent('$media.video.key'),
          },
        },
      },
    ]).exec();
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
