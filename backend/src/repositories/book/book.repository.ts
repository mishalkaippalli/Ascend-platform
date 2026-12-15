import { Types } from 'mongoose';

import type {
  IBookRepository,
  IFindPublisherBooksOptions,
  IFindPublishedBooksOptions,
  IPaginatedBooksResult,
  IPublishedBookDetailsRecord,
  IPublishedBookListRow,
} from '../../interfaces/repository/IBookRepository';
import type { ClientSession, PipelineStage } from 'mongoose';

import type {
  IGetAdminBooksQueryDTO,
  IGetAdminBooksResultDTO,
} from '../../dtos/admin-book.dto';

import {
  type BookReviewDecision,
  BookStatus,
  ChatbotIndexingStatus,
} from '../../types/book.types';

import { Author } from '../../models/author/author.model';
import { Book, BookDocument, IBook } from '../../models/book/book.model';
import { Category } from '../../models/category/category.model';
import { Publisher } from '../../models/publisher/publisher.model';
import { User } from '../../models/user/user.model';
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

  async findPublishedBookBySlug(
    slug: string,
  ): Promise<IPublishedBookDetailsRecord | null> {
    // Select only the fields needed to build the public book details response.
    return this._model
      .findOne({ slug, status: BookStatus.PUBLISHED })
      .select({
        _id: 1,
        publisherId: 1,
        slug: 1,
        title: 1,
        description: 1,
        authorIds: 1,
        categoryIds: 1,
        language: 1,
        coverImage: 1,
        previewText: 1,
        promotionalVideo: 1,
        audioPreview: 1,
        priceInPaise: 1,
        salePriceInPaise: 1,
      })
      .lean<IPublishedBookDetailsRecord>()
      .exec();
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

  async updateByIdAndPublisherId(
    bookId: Types.ObjectId,
    publisherId: Types.ObjectId,
    allowedStatuses: readonly BookStatus[],
    fields: Partial<IBook>,
    removeSalePrice: boolean,
  ): Promise<BookDocument | null> {
    // Apply the field edits and any sale-price removal in one database write.
    return this._model
      .findOneAndUpdate(
        { _id: bookId, publisherId, status: { $in: allowedStatuses } },
        {
          $set: fields,
          ...(removeSalePrice ? { $unset: { salePriceInPaise: 1 } } : {}),
        },
        { returnDocument: 'after', runValidators: true },
      )
      .exec();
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

  async findAdminBooks(
    query: IGetAdminBooksQueryDTO,
  ): Promise<{ books: IGetAdminBooksResultDTO['books']; total: number }> {
    const { page, limit, status, search } = query;
    const skip = Math.min((page - 1) * limit, Number.MAX_SAFE_INTEGER);
    const title = search
      ? new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      : undefined;

    const pipeline: PipelineStage[] = [
      { $match: { status, ...(title && { title }) } },
      { $sort: { submittedAt: 1, _id: 1 } },
      {
        $facet: {
          books: [
            { $skip: skip },
            { $limit: limit },
            {
              $lookup: {
                from: Publisher.collection.name,
                localField: 'publisherId',
                foreignField: '_id',
                as: 'publisherProfile',
              },
            },
            {
              $lookup: {
                from: User.collection.name,
                localField: 'publisherProfile.userId',
                foreignField: '_id',
                as: 'publisherUser',
              },
            },
            {
              $project: {
                _id: 0,
                id: { $toString: '$_id' },
                title: 1,
                status: 1,
                submittedAt: { $ifNull: ['$submittedAt', null] },
                publisher: {
                  id: { $toString: '$publisherId' },
                  name: {
                    $ifNull: [
                      { $arrayElemAt: ['$publisherProfile.organizationName', 0] },
                      { $arrayElemAt: ['$publisherUser.name', 0] },
                      null,
                    ],
                  },
                },
              },
            },
          ],
          count: [{ $count: 'total' }],
        },
      },
    ];

    const [result] = await this._model
      .aggregate<{
        books: IGetAdminBooksResultDTO['books'];
        count: { total: number }[];
      }>(pipeline)
      .allowDiskUse(true)
      .exec();

    return {
      books: result?.books ?? [],
      total: result?.count[0]?.total ?? 0,
    };
  }

  async findPublishedBooks({
    page,
    limit,
    categoryId,
    search,
    bookIds,
  }: IFindPublishedBooksOptions): Promise<{ books: IPublishedBookListRow[]; total: number }> {
    const skip = Math.min((page - 1) * limit, Number.MAX_SAFE_INTEGER);
    const title = search
      ? new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      : undefined;
    const pipeline: PipelineStage[] = [
      {
        $match: {
          status: BookStatus.PUBLISHED,
          ...(categoryId && { categoryIds: categoryId }),
          ...(title && { title }),
          ...(bookIds !== undefined && { _id: { $in: bookIds } }),
        },
      },
      { $sort: { publishedAt: -1, _id: -1 } },
      // Count all matches, but look up names only for the requested page.
      {
        $facet: {
          books: [
            { $skip: skip },
            { $limit: limit },
            {
              $lookup: {
                from: Author.collection.name,
                localField: 'authorIds',
                foreignField: '_id',
                let: { bookAuthorIds: '$authorIds' },
                pipeline: [
                  {
                    $set: {
                      position: { $indexOfArray: ['$$bookAuthorIds', '$_id'] },
                    },
                  },
                  { $sort: { position: 1 } },
                  { $project: { _id: 0, name: 1 } },
                ],
                as: 'authors',
              },
            },
            {
              $lookup: {
                from: Category.collection.name,
                localField: 'categoryIds',
                foreignField: '_id',
                pipeline: [
                  { $match: { isActive: true } },
                  { $sort: { name: 1, _id: 1 } },
                  { $project: { _id: 0, id: { $toString: '$_id' }, name: 1 } },
                ],
                as: 'categories',
              },
            },
            {
              $project: {
                _id: 0,
                id: { $toString: '$_id' },
                publisherId: { $toString: '$publisherId' },
                slug: 1,
                title: 1,
                authorNames: '$authors.name',
                categories: 1,
                language: { $ifNull: ['$language', null] },
                coverImageKey: { $ifNull: ['$coverImage.key', null] },
                priceInPaise: 1,
                salePriceInPaise: { $ifNull: ['$salePriceInPaise', null] },
              },
            },
          ],
          count: [{ $count: 'total' }],
        },
      },
    ];

    const [result] = await this._model
      .aggregate<{ books: IPublishedBookListRow[]; count: { total: number }[] }>(
        pipeline,
      )
      .exec();

    return {
      books: result?.books ?? [],
      total: result?.count[0]?.total ?? 0,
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

  async applyReviewDecision(
    bookId: Types.ObjectId,
    adminId: Types.ObjectId,
    submissionCount: number,
    decision: BookReviewDecision,
  ): Promise<BookDocument | null> {
    const filter = { _id: bookId, submissionCount };
    const now = new Date();
    const options = { returnDocument: 'after', runValidators: true } as const;

    if (decision.action === 'publish') {
      return this._model.findOneAndUpdate(
        { ...filter, status: BookStatus.APPROVED, reviewedBy: adminId },
        { $set: { status: BookStatus.PUBLISHED, publishedAt: now } },
        options,
      ).exec();
    }

    const reviewFields = { reviewedBy: adminId, reviewedAt: now };
    const update =
      decision.action === 'reject'
        ? {
            ...reviewFields,
            status: BookStatus.REJECTED,
            rejectionReason: decision.reason,
          }
        : { ...reviewFields, status: BookStatus.APPROVED };

    return this._model.findOneAndUpdate(
      { ...filter, status: BookStatus.PENDING_REVIEW },
      { $set: update },
      options,
    ).exec();
  }
}
