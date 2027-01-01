import type { Types } from 'mongoose';

import { BOOK_MESSAGES } from '../../constants/messages';
import type {
  IBookRatingReviewDTO,
  IGetBookReviewsQueryDTO,
  IGetBookReviewsResultDTO,
  ISaveBookRatingReviewDTO,
} from '../../dtos/book-rating-review.dto';
import { BadRequestError } from '../../errors/bad-request.error';
import { ForbiddenError } from '../../errors/forbidden.error';
import { NotFoundError } from '../../errors/not-found.error';
import type { IBookAccessRepository } from '../../interfaces/repository/IBookAccessRepository';
import type { IBookRatingReviewRepository } from '../../interfaces/repository/IBookRatingReviewRepository';
import type { IBookRepository } from '../../interfaces/repository/IBookRepository';
import type { IBookRatingReviewService } from '../../interfaces/service/book/IBookRatingReviewService';
import type { IBookRatingReview } from '../../models/book/book-rating-review.model';
import { BookStatus } from '../../types/book.types';

export class BookRatingReviewService implements IBookRatingReviewService {
  constructor(
    private readonly _reviewRepository: IBookRatingReviewRepository,
    private readonly _bookAccessRepository: Pick<
      IBookAccessRepository,
      'findOwnedBookIds'
    >,
    private readonly _bookRepository: Pick<IBookRepository, 'findById'>,
  ) {}

  async getPublicReviews(
    bookId: Types.ObjectId,
    query: IGetBookReviewsQueryDTO,
  ): Promise<IGetBookReviewsResultDTO> {
    const book = await this._bookRepository.findById(bookId);
    if (!book || book.status !== BookStatus.PUBLISHED) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    const result = await this._reviewRepository.findPublicPageByBookId(
      bookId,
      query,
    );

    return {
      reviews: result.reviews.map((review) => ({
        ...this.toReviewDTO(review),
        reviewerName: review.reviewerName?.trim() || 'Ascend user',
      })),
      summary: {
        averageRating: result.averageRating,
        totalRatings: result.total,
      },
      pagination: {
        page: query.page,
        limit: query.limit,
        total: result.total,
        totalPages: Math.ceil(result.total / query.limit),
      },
    };
  }

  async getMyReview(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<IBookRatingReviewDTO | null> {
    await this.requireBookAccess(userId, bookId);
    const review = await this._reviewRepository.findByUserAndBook(
      userId,
      bookId,
    );
    return review ? this.toReviewDTO(review) : null;
  }

  async saveMyReview(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    data: ISaveBookRatingReviewDTO,
  ): Promise<IBookRatingReviewDTO> {
    await this.requireBookAccess(userId, bookId);
    const book = await this._bookRepository.findById(bookId);
    if (!book || book.status !== BookStatus.PUBLISHED) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }
    if (!Number.isInteger(data.rating) || data.rating < 1 || data.rating > 5) {
      throw new BadRequestError('Rating must be an integer from 1 to 5.');
    }

    const review = await this._reviewRepository.saveByUserAndBook(
      userId,
      bookId,
      data,
    );
    return this.toReviewDTO(review);
  }

  async deleteMyReview(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<void> {
    await this._reviewRepository.deleteByUserAndBook(userId, bookId);
  }

  private async requireBookAccess(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<void> {
    const ownedBookIds = await this._bookAccessRepository.findOwnedBookIds(
      userId,
      [bookId],
    );
    if (ownedBookIds.length === 0) {
      throw new ForbiddenError('You need access to this book to review it.');
    }
  }

  private toReviewDTO(
    review: Pick<
      IBookRatingReview,
      'bookId' | 'rating' | 'reviewText' | 'createdAt' | 'updatedAt'
    > & { _id: Types.ObjectId },
  ): IBookRatingReviewDTO {
    return {
      id: review._id.toString(),
      bookId: review.bookId.toString(),
      rating: review.rating,
      reviewText: review.reviewText ?? null,
      createdAt: review.createdAt.toISOString(),
      updatedAt: review.updatedAt.toISOString(),
    };
  }
}
