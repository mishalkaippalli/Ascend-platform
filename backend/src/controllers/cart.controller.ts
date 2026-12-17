import type { Request, Response } from 'express';

import { HttpStatusCode } from '../constants/http-status-code';
import { AUTH_MESSAGES, BOOK_MESSAGES } from '../constants/messages';
import { BadRequestError } from '../errors/bad-request.error';
import { UnauthorizedError } from '../errors/unauthorized.error';
import type { ICartService } from '../interfaces/service/cart/ICartService';
import { sendSuccessResponse } from '../utils/api-response.util';
import { cartBookIdSchema } from '../validators/cart.validator';

export class CartController {
  constructor(private readonly _cartService: ICartService) {}

  async getCart(req: Request, res: Response): Promise<void> {
    const cart = await this._cartService.getCart(this.getUserId(req));
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Cart retrieved successfully.',
      cart,
    );
  }

  async addBook(req: Request, res: Response): Promise<void> {
    const { item, created } = await this._cartService.addBook(
      this.getUserId(req),
      this.getBookId(req),
    );
    sendSuccessResponse(
      res,
      created ? HttpStatusCode.CREATED : HttpStatusCode.OK,
      'Book added to cart.',
      item,
    );
  }

  async removeBook(req: Request, res: Response): Promise<void> {
    await this._cartService.removeBook(
      this.getUserId(req),
      this.getBookId(req),
    );
    sendSuccessResponse(res, HttpStatusCode.OK, 'Book removed from cart.');
  }

  private getUserId(req: Request): string {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }
    return req.user.id;
  }

  private getBookId(req: Request): string {
    const bookId = cartBookIdSchema.safeParse(req.params.bookId);
    if (!bookId.success) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }
    return bookId.data;
  }
}
