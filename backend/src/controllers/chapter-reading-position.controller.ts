import type { Request, Response } from 'express';
import { Types } from 'mongoose';

import { HttpStatusCode } from '../constants/http-status-code';
import { AUTH_MESSAGES } from '../constants/messages';
import { BadRequestError } from '../errors/bad-request.error';
import { UnauthorizedError } from '../errors/unauthorized.error';
import type { IChapterReadingPositionService } from '../interfaces/service/book/IChapterReadingPositionService';
import { sendSuccessResponse } from '../utils/api-response.util';
import type { SaveChapterTextPositionBody } from '../validators/chapter-reading-position.validator';
import { chapterCompletionParamsSchema } from '../validators/reading-progress.validator';

function readChapterRequest(req: Request) {
  if (!req.user) {
    throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
  }

  const params = chapterCompletionParamsSchema.safeParse(req.params);
  if (!params.success) {
    throw new BadRequestError('Invalid book ID or chapter number.');
  }

  return {
    userId: new Types.ObjectId(req.user.id),
    bookId: new Types.ObjectId(params.data.bookId),
    chapterNumber: params.data.chapterNumber,
  };
}

export class ChapterReadingPositionController {
  constructor(
    private readonly _positionService: IChapterReadingPositionService,
  ) {}

  async getTextPosition(req: Request, res: Response): Promise<void> {
    const { userId, bookId, chapterNumber } = readChapterRequest(req);
    const position = await this._positionService.getTextPosition(
      userId,
      bookId,
      chapterNumber,
    );

    res.set('Cache-Control', 'private, no-store');
    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Chapter text position retrieved successfully.',
      position,
    );
  }

  async saveTextPosition(
    req: Request<Request['params'], unknown, SaveChapterTextPositionBody>,
    res: Response,
  ): Promise<void> {
    const { userId, bookId, chapterNumber } = readChapterRequest(req);
    await this._positionService.saveTextPosition(
      userId,
      bookId,
      chapterNumber,
      req.body.paragraphIndex,
      req.body.characterOffset,
    );

    res.status(HttpStatusCode.NO_CONTENT).end();
  }
}
