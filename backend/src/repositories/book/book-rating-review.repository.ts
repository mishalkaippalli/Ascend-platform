import { mongo, type Types } from 'mongoose';

import type {
  IBookRatingReviewRepository,
  IBookRatingSummaryRow,
  IPublicBookReviewPage,
  PublicBookReviewRow,
  SaveBookRatingReviewData,
} from '../../interfaces/repository/IBookRatingReviewRepository';
import { BookRatingReview } from '../../models/book/book-rating-review.model';
import { User } from '../../models/user/user.model';

export class BookRatingReviewRepository implements IBookRatingReviewRepository {
  async findRatingSummariesByBookIds(
    bookIds: readonly Types.ObjectId[],
  ): Promise<IBookRatingSummaryRow[]> {
    if (bookIds.length === 0) return [];

    return BookRatingReview.aggregate<IBookRatingSummaryRow>([
      { $match: { bookId: { $in: bookIds } } },
      {
        $group: {
          _id: '$bookId',
          averageRating: { $avg: '$rating' },
          totalRatings: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          bookId: '$_id',
          averageRating: 1,
          totalRatings: 1,
        },
      },
    ]).exec();
  }

  async findPublicPageByBookId(
    bookId: Types.ObjectId,
    options: { page: number; limit: number },
  ): Promise<IPublicBookReviewPage> {
    const [result] = await BookRatingReview.aggregate<{
      reviews: PublicBookReviewRow[];
      summary: { total: number; averageRating: number }[];
    }>([
      { $match: { bookId } },
      {
        $facet: {
          reviews: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $skip: (options.page - 1) * options.limit },
            { $limit: options.limit },
            {
              $lookup: {
                from: User.collection.name,
                localField: 'userId',
                foreignField: '_id',
                pipeline: [{ $project: { _id: 0, name: 1 } }],
                as: 'reviewer',
              },
            },
            {
              $project: {
                _id: 1,
                bookId: 1,
                rating: 1,
                reviewText: 1,
                createdAt: 1,
                updatedAt: 1,
                reviewerName: {
                  $ifNull: [{ $arrayElemAt: ['$reviewer.name', 0] }, null],
                },
              },
            },
          ],
          summary: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                averageRating: { $avg: '$rating' },
              },
            },
          ],
        },
      },
    ]).exec();

    return {
      reviews: result?.reviews ?? [],
      total: result?.summary[0]?.total ?? 0,
      averageRating: result?.summary[0]?.averageRating ?? null,
    };
  }

  async findByUserAndBook(userId: Types.ObjectId, bookId: Types.ObjectId) {
    return BookRatingReview.findOne({ userId, bookId }).exec();
  }

  async saveByUserAndBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    data: SaveBookRatingReviewData,
  ) {
    const reviewText = data.reviewText?.trim();
    const update = {
      $set: { rating: data.rating, ...(reviewText ? { reviewText } : {}) },
      ...(!reviewText ? { $unset: { reviewText: 1 } } : {}),
    };
    const save = (upsert: boolean) =>
      BookRatingReview.findOneAndUpdate({ userId, bookId }, update, {
        upsert,
        returnDocument: 'after',
        runValidators: true,
      })
        .orFail()
        .exec();

    try {
      return await save(true);
    } catch (error) {
      if (
        error instanceof mongo.MongoServerError &&
        error.code === 11000 &&
        error.keyPattern?.userId === 1 &&
        error.keyPattern?.bookId === 1
      ) {
        return save(false);
      }
      throw error;
    }
  }

  async deleteByUserAndBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<boolean> {
    const result = await BookRatingReview.deleteOne({ userId, bookId }).exec();
    return result.deletedCount === 1;
  }
}
