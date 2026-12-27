import type { Request, Response } from 'express';
import { Types } from 'mongoose';

import { HttpStatusCode } from '../constants/http-status-code';
import {
  AUTH_MESSAGES,
  BOOK_CHAPTER_MESSAGES,
  BOOK_MESSAGES,
} from '../constants/messages';
import { BadRequestError } from '../errors/bad-request.error';
import { UnauthorizedError } from '../errors/unauthorized.error';
import type { IPurchasedBookService } from '../interfaces/service/book/IPurchasedBookService';
import { sendSuccessResponse } from '../utils/api-response.util';

function parseBookId(value: unknown): Types.ObjectId {
  if (typeof value !== 'string' || !Types.ObjectId.isValid(value)) {
    throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
  }

  return new Types.ObjectId(value);
}

function parseChapterNumber(value: unknown): number {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw new BadRequestError(BOOK_CHAPTER_MESSAGES.INVALID_NUMBER);
  }

  const chapterNumber = Number(value);
  if (!Number.isSafeInteger(chapterNumber) || chapterNumber < 1) {
    throw new BadRequestError(BOOK_CHAPTER_MESSAGES.INVALID_NUMBER);
  }

  return chapterNumber;
}

export class PurchasedBookController {
  constructor(private readonly _purchasedBookService: IPurchasedBookService) {}

  async getOverview(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const overview = await this._purchasedBookService.getPurchasedBookOverview(
      new Types.ObjectId(req.user.id),
      parseBookId(req.params.bookId),
    );

    res.set('Cache-Control', 'private, no-store');
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Book overview retrieved successfully.',
      overview,
    );
  }

  async getChapter(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const chapter = await this._purchasedBookService.getPurchasedBookChapter(
      new Types.ObjectId(req.user.id),
      parseBookId(req.params.bookId),
      parseChapterNumber(req.params.chapterNumber),
    );

    res.set('Cache-Control', 'private, no-store');
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Chapter retrieved successfully.',
      chapter,
    );
  }
}
