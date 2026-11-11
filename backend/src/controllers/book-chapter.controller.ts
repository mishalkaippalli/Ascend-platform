import { Request, Response } from 'express';
import { Types } from 'mongoose';

import { BadRequestError } from '../errors/bad-request.error';
import { IBookChapterService } from '../interfaces/service/book/IBookChapterService';
import { HttpStatusCode } from '../constants/http-status-code';
import { sendSuccessResponse } from '../utils/api-response.util';

import { UnauthorizedError } from '../errors/unauthorized.error';

import type {
  ICreateBookChapterDTO,
  IUpdateBookChapterDTO,
} from '../dtos/book-chapter.dto';

function parseBookId(bookId: unknown): Types.ObjectId {                      // Validate the route parameter before converting it to an ObjectId.
  if (
    typeof bookId !== 'string' ||
    !Types.ObjectId.isValid(bookId)
  ) {
    throw new BadRequestError('Invalid book ID.');
  }

  return new Types.ObjectId(bookId);
}

export class BookChapterController {
  constructor(
    private readonly _bookChapterService: IBookChapterService,
  ) {}

  async createChapter(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookObjectId = parseBookId(req.params.bookId);

    const chapter = await this._bookChapterService.createChapter(
      userId,
      bookObjectId,
      req.body as ICreateBookChapterDTO,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.CREATED,
      'Book chapter created successfully.',
      chapter,
    );
  }

  async updateChapter(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookObjectId = parseBookId(req.params.bookId);

    const chapterNumber = Number(req.params.chapterNumber);

    if (!Number.isInteger(chapterNumber) || chapterNumber < 1) {
      throw new BadRequestError('Invalid chapter number.');
    }

    const chapter = await this._bookChapterService.updateChapter(
      userId,
      bookObjectId,
      chapterNumber,
      req.body as IUpdateBookChapterDTO,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Book chapter updated successfully.',
      chapter,
    );
  }
  async getChaptersByBookId(
    req: Request,
    res: Response,
  ): Promise<void> {
   
    const bookObjectId = parseBookId(req.params.bookId);

    const chapters =
      await this._bookChapterService.getChaptersByBookId(
        bookObjectId,
      );

    
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Book chapters retrieved successfully.',
      chapters,
    );
  }

  async getChapterByNumber(
    req: Request,
    res: Response,
  ): Promise<void> {
    const bookObjectId = parseBookId(req.params.bookId);
   
    const parsedChapterNumber = Number(req.params.chapterNumber);

    if (
      !Number.isInteger(parsedChapterNumber) ||
      parsedChapterNumber < 1
    ) {
      throw new BadRequestError('Invalid chapter number.');
    }

    const chapter =
      await this._bookChapterService.getChapterByNumber(
        bookObjectId,
        parsedChapterNumber,
      );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Book chapter retrieved successfully.',
      chapter,
    );
  }
}
