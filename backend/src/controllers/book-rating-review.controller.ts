import type { Request, Response } from 'express';
import { Types } from 'mongoose';

import { HttpStatusCode } from '../constants/http-status-code';
import { AUTH_MESSAGES, BOOK_MESSAGES } from '../constants/messages';
import { BadRequestError } from '../errors/bad-request.error';
import { UnauthorizedError } from '../errors/unauthorized.error';
import type { IBookRatingReviewService } from '../interfaces/service/book/IBookRatingReviewService';
import { sendSuccessResponse } from '../utils/api-response.util';
import type {
  BookReviewsQuery,
  SaveBookRatingReviewBody,
} from '../validators/book-rating-review.validator';

function readReviewRequest(req: Request) {
  if (!req.user) {
    throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
  }
  const { bookId } = req.params;
  if (typeof bookId !== 'string' || !Types.ObjectId.isValid(bookId)) {
    throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
  }

  return {
    userId: new Types.ObjectId(req.user.id),
    bookId: new Types.ObjectId(bookId),
  };
}

export class BookRatingReviewController {
  constructor(private readonly _reviewService: IBookRatingReviewService) {}

  async getPublicReviews(req: Request, res: Response): Promise<void> {
    const { bookId } = req.params;
    if (typeof bookId !== 'string' || !Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const query = res.locals.validatedQuery as BookReviewsQuery;
    const result = await this._reviewService.getPublicReviews(
      new Types.ObjectId(bookId),
      query,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Book reviews retrieved successfully.',
      result,
    );
  }

  async getMyReview(req: Request, res: Response): Promise<void> {
    const { userId, bookId } = readReviewRequest(req);
    const review = await this._reviewService.getMyReview(userId, bookId);

    res.set('Cache-Control', 'private, no-store');
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Your book review retrieved successfully.',
      review,
    );
  }

  async saveMyReview(
    req: Request<Request['params'], unknown, SaveBookRatingReviewBody>,
    res: Response,
  ): Promise<void> {
    const { userId, bookId } = readReviewRequest(req);
    const { rating, reviewText } = req.body;
    const review = await this._reviewService.saveMyReview(userId, bookId, {
      rating,
      ...(reviewText !== undefined ? { reviewText } : {}),
    });

    res.set('Cache-Control', 'private, no-store');
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Your book review saved successfully.',
      review,
    );
  }

  async deleteMyReview(req: Request, res: Response): Promise<void> {
    const { userId, bookId } = readReviewRequest(req);
    await this._reviewService.deleteMyReview(userId, bookId);
    res.status(HttpStatusCode.NO_CONTENT).end();
  }
}
