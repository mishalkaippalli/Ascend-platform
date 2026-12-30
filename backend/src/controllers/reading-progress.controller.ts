import type { Request, Response } from 'express';
import { Types } from 'mongoose';

import { HttpStatusCode } from '../constants/http-status-code';
import { AUTH_MESSAGES, BOOK_MESSAGES } from '../constants/messages';
import { BadRequestError } from '../errors/bad-request.error';
import { UnauthorizedError } from '../errors/unauthorized.error';
import type { IReadingProgressService } from '../interfaces/service/book/IReadingProgressService';
import { sendSuccessResponse } from '../utils/api-response.util';
import {
  bookProgressParamsSchema,
  chapterCompletionParamsSchema,
} from '../validators/reading-progress.validator';

export class ReadingProgressController {
  constructor(
    private readonly _readingProgressService: IReadingProgressService,
  ) {}

  async getProgress(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const params = bookProgressParamsSchema.safeParse(req.params);
    if (!params.success) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const progress = await this._readingProgressService.getProgress(
      new Types.ObjectId(req.user.id),
      new Types.ObjectId(params.data.bookId),
    );

    res.set('Cache-Control', 'private, no-store');
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Reading progress retrieved successfully.',
      progress,
    );
  }

  async saveLastOpenedChapter(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const params = chapterCompletionParamsSchema.safeParse(req.params);
    if (!params.success) {
      throw new BadRequestError('Invalid book ID or chapter number.');
    }

    await this._readingProgressService.saveLastOpenedChapter(
      new Types.ObjectId(req.user.id),
      new Types.ObjectId(params.data.bookId),
      params.data.chapterNumber,
    );

    res.status(HttpStatusCode.NO_CONTENT).end();
  }

  markChapterComplete(req: Request, res: Response): Promise<void> {
    return this.updateChapterCompletion(req, res, true);
  }

  unmarkChapterComplete(req: Request, res: Response): Promise<void> {
    return this.updateChapterCompletion(req, res, false);
  }

  private async updateChapterCompletion(
    req: Request,
    res: Response,
    completed: boolean,
  ): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const params = chapterCompletionParamsSchema.safeParse(req.params);
    if (!params.success) {
      throw new BadRequestError('Invalid book ID or chapter number.');
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookId = new Types.ObjectId(params.data.bookId);
    const { chapterNumber } = params.data;
    const progress = completed
      ? await this._readingProgressService.markChapterComplete(
          userId,
          bookId,
          chapterNumber,
        )
      : await this._readingProgressService.unmarkChapterComplete(
          userId,
          bookId,
          chapterNumber,
        );

    res.set('Cache-Control', 'private, no-store');
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      completed ? 'Chapter marked as read.' : 'Chapter marked as unread.',
      progress,
    );
  }
}
