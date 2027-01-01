import type { Types } from 'mongoose';

import type {
  IGetBookReviewsQueryDTO,
  IGetBookReviewsResultDTO,
  IBookRatingReviewDTO,
  ISaveBookRatingReviewDTO,
} from '../../../dtos/book-rating-review.dto';

export interface IBookRatingReviewService {
  getPublicReviews(
    bookId: Types.ObjectId,
    query: IGetBookReviewsQueryDTO,
  ): Promise<IGetBookReviewsResultDTO>;

  getMyReview(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<IBookRatingReviewDTO | null>;

  saveMyReview(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    data: ISaveBookRatingReviewDTO,
  ): Promise<IBookRatingReviewDTO>;

  deleteMyReview(userId: Types.ObjectId, bookId: Types.ObjectId): Promise<void>;
}
