import type { Request, Response } from 'express';

import { HttpStatusCode } from '../constants/http-status-code';
import { AUTH_MESSAGES } from '../constants/messages';
import { UnauthorizedError } from '../errors/unauthorized.error';
import type { IMyBooksService } from '../interfaces/service/book/IMyBooksService';
import { sendSuccessResponse } from '../utils/api-response.util';
import type { MyBooksQuery } from '../validators/my-books.validator';

export class MyBooksController {
  constructor(private readonly _myBooksService: IMyBooksService) {}

  async getMyBooks(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const { page, limit } = res.locals.validatedQuery as MyBooksQuery;
    const result = await this._myBooksService.getMyBooks(
      req.user.id,
      page,
      limit,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'My Books retrieved successfully.',
      result,
    );
  }
}
