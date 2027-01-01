import type { HydratedDocument, Types } from 'mongoose';

import type { IBookRatingReview } from '../../models/book/book-rating-review.model';

export type SaveBookRatingReviewData = Pick<
  IBookRatingReview,
  'rating' | 'reviewText'
>;

export type PublicBookReviewRow = Pick<
  IBookRatingReview,
  'bookId' | 'rating' | 'reviewText' | 'createdAt' | 'updatedAt'
> & {
  _id: Types.ObjectId;
  reviewerName: string | null;
};

export interface IPublicBookReviewPage {
  reviews: PublicBookReviewRow[];
  total: number;
  averageRating: number | null;
}

export interface IBookRatingSummaryRow {
  bookId: Types.ObjectId;
  averageRating: number;
  totalRatings: number;
}

export interface IBookRatingReviewRepository {
  findRatingSummariesByBookIds(
    bookIds: readonly Types.ObjectId[],
  ): Promise<IBookRatingSummaryRow[]>;

  findPublicPageByBookId(
    bookId: Types.ObjectId,
    options: { page: number; limit: number },
  ): Promise<IPublicBookReviewPage>;

  findByUserAndBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<HydratedDocument<IBookRatingReview> | null>;

  saveByUserAndBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    data: SaveBookRatingReviewData,
  ): Promise<HydratedDocument<IBookRatingReview>>;

  deleteByUserAndBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<boolean>;
}
