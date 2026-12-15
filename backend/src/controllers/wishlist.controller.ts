import type { Request, Response } from 'express';

import { HttpStatusCode } from '../constants/http-status-code';
import { AUTH_MESSAGES, BOOK_MESSAGES } from '../constants/messages';
import { BadRequestError } from '../errors/bad-request.error';
import { UnauthorizedError } from '../errors/unauthorized.error';
import type { IWishlistService } from '../interfaces/service/wishlist/IWishlistService';
import { sendSuccessResponse } from '../utils/api-response.util';
import {
  wishlistBookIdSchema,
  type WishlistQuery,
  type WishlistStatusQuery,
} from '../validators/wishlist.validator';

export class WishlistController {
  constructor(private readonly _wishlistService: IWishlistService) {}

  async getWishlist(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const { page, limit } = res.locals.validatedQuery as WishlistQuery;
    const result = await this._wishlistService.getWishlist(
      req.user.id,
      page,
      limit,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Wishlist retrieved successfully.',
      result,
    );
  }

  async getWishlistStatus(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const { bookIds } = res.locals.validatedQuery as WishlistStatusQuery;
    const result = await this._wishlistService.getWishlistStatus(
      req.user.id,
      bookIds,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Wishlist status retrieved successfully.',
      result,
    );
  }

  async saveBook(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const bookId = wishlistBookIdSchema.safeParse(req.params.bookId);
    if (!bookId.success) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const { item, created } = await this._wishlistService.saveBook(
      req.user.id,
      bookId.data,
    );
    sendSuccessResponse(
      res,
      created ? HttpStatusCode.CREATED : HttpStatusCode.OK,
      'Book saved to wishlist.',
      item,
    );
  }

  async removeBook(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const bookId = wishlistBookIdSchema.safeParse(req.params.bookId);
    if (!bookId.success) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    await this._wishlistService.removeBook(req.user.id, bookId.data);
    sendSuccessResponse(res, HttpStatusCode.OK, 'Book removed from wishlist.');
  }
}
