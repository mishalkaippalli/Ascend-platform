import { Types } from 'mongoose';

import {
  IBookRepository,
  IFindPublisherBooksOptions,
  IPaginatedBooksResult,
} from '../../interfaces/repository/IBookRepository';
import type { ClientSession } from 'mongoose';

import {
  BookStatus,
  ChatbotIndexingStatus,
} from '../../types/book.types';

import { Book, BookDocument, IBook } from '../../models/book/book.model';
import { BaseRepository } from '../base.repository';


export class BookRepository
  extends BaseRepository<IBook, Partial<IBook>, Partial<IBook>>
  implements IBookRepository
{
  constructor() {
    super(Book);
  }

  async findBySlug(slug: string): Promise<BookDocument | null> {
    return this._model.findOne({ slug }).exec();
  }

  async findByPublisherId(
    publisherId: Types.ObjectId,
  ): Promise<BookDocument[]> {
    return this._model.find({ publisherId }).sort({ createdAt: -1 }).exec();
  }

  async findByIdAndPublisherId(
    bookId: Types.ObjectId,
    publisherId: Types.ObjectId,
    session?: ClientSession,
  ): Promise<BookDocument | null> {
    const query = this._model.findOne({
      _id: bookId,
      publisherId,
    });

    if (session) {
      query.session(session);
    }

    return query.exec();
  }

  async deleteByIdAndPublisherId(
    bookId: Types.ObjectId,
    publisherId: Types.ObjectId,
    allowedStatuses: readonly BookStatus[],
    session: ClientSession,
  ): Promise<BookDocument | null> {
    return this._model.findOneAndDelete(
      { _id: bookId, publisherId, status: { $in: allowedStatuses } },
      { session },
    ).exec();
  }

  async findByPublisherIdPaginated(
    publisherId: Types.ObjectId,
    options: IFindPublisherBooksOptions,
  ): Promise<IPaginatedBooksResult> {

    const {
      page,
      limit,
      status,
      search,
      sortBy,
      sortOrder,
    } = options;

    const filter = {
      publisherId,
      ...(status ? { status } : {}),
      ...(search
        ? {
            title: new RegExp(
              search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
              'i',
            ),
          }
        : {}),
    };

    if (status) {
      filter.status = status;
    }

    if (search) {
      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        '\\$&',
      );

      filter.title = new RegExp(escapedSearch, 'i');
    }

    const sortDirection: 1 | -1 =
      sortOrder === 'asc' ? 1 : -1;

    const sortOptions = {
      [sortBy]: sortDirection,
    };

    const skip = (page - 1) * limit;

    const [books, total] = await Promise.all([
      this._model
        .find(filter)
        .sort(sortOptions)
        .skip(skip)
        .limit(limit)
        .exec(),

      this._model.countDocuments(filter).exec(),
    ]);

    return {
      books,
      total,
    };
  }

  async decrementChapterCountAndInvalidateChatbot(
    bookId: Types.ObjectId,
    publisherId: Types.ObjectId,
    session: ClientSession,
  ): Promise<BookDocument | null> {
    return this._model
      .findOneAndUpdate(
        {
          _id: bookId,
          publisherId,
          status: {
            $in: [BookStatus.DRAFT, BookStatus.REJECTED],
          },
          totalChapters: { $gt: 0 },
        },
        {
          $inc: {
            totalChapters: -1,
            'aiChatbot.contentVersion': 1,
          },
          $set: {
            'aiChatbot.indexingStatus': ChatbotIndexingStatus.PENDING,
          },
        },
        {
          session,
          returnDocument: 'after',
          runValidators: true,
        },
      )
      .exec();
  }
}
