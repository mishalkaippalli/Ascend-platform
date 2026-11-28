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
  IGenerateChapterMediaUploadUrlDTO,
  ICompleteChapterMediaUploadDTO,
} from '../dtos/book-chapter.dto';

function parseBookId(bookId: unknown): Types.ObjectId {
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

  // Delete a chapter belonging to the publisher's book.
  async deleteChapter(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookObjectId = parseBookId(req.params.bookId);

    const chapterNumber = Number(req.params.chapterNumber);

    if (!Number.isInteger(chapterNumber) || chapterNumber < 1) {
      throw new BadRequestError('Invalid chapter number.');
    }

    const result = await this._bookChapterService.deleteChapter(
      userId,
      bookObjectId,
      chapterNumber,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Book chapter deleted successfully.',
      result,
    );
  }

  async getChaptersByBookId(
    req: Request,
    res: Response,
  ): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookObjectId = parseBookId(req.params.bookId);

    const chapters =
      await this._bookChapterService.getChaptersByBookId(
        userId,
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
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);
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
        userId,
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

  async generateChapterMediaUploadUrl(
    req: Request,
    res: Response,
  ): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookObjectId = parseBookId(req.params.bookId);
    const chapterNumber = Number(req.params.chapterNumber);

    if (!Number.isInteger(chapterNumber) || chapterNumber < 1) {
      throw new BadRequestError('Invalid chapter number.');
    }

    const result =
      await this._bookChapterService.generateChapterMediaUploadUrl(
        userId,
        bookObjectId,
        chapterNumber,
        req.body as IGenerateChapterMediaUploadUrlDTO,
      );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Chapter media upload URL generated successfully.',
      result,
    );
  }

  async completeChapterMediaUpload(
    req: Request,
    res: Response,
  ): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookObjectId = parseBookId(req.params.bookId);
    const chapterNumber = Number(req.params.chapterNumber);

    if (!Number.isInteger(chapterNumber) || chapterNumber < 1) {
      throw new BadRequestError('Invalid chapter number.');
    }

    const chapter =
      await this._bookChapterService.completeChapterMediaUpload(
        userId,
        bookObjectId,
        chapterNumber,
        req.body as ICompleteChapterMediaUploadDTO,
      );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Chapter media uploaded successfully.',
      chapter,
    );
  }
}

// import { Request, Response } from 'express';
// import { Types } from 'mongoose';

// import { BadRequestError } from '../errors/bad-request.error';
// import { IBookChapterService } from '../interfaces/service/book/IBookChapterService';
// import { HttpStatusCode } from '../constants/http-status-code';
// import { sendSuccessResponse } from '../utils/api-response.util';

// import { UnauthorizedError } from '../errors/unauthorized.error';

// import type {
//   ICreateBookChapterDTO,
//   IUpdateBookChapterDTO,
//   IGenerateChapterMediaUploadUrlDTO,
//   ICompleteChapterMediaUploadDTO,
// } from '../dtos/book-chapter.dto';

// function parseBookId(bookId: unknown): Types.ObjectId {                      // Validate the route parameter before converting it to an ObjectId.
//   if (
//     typeof bookId !== 'string' ||
//     !Types.ObjectId.isValid(bookId)
//   ) {
//     throw new BadRequestError('Invalid book ID.');
//   }

//   return new Types.ObjectId(bookId);
// }

// export class BookChapterController {
//   constructor(
//     private readonly _bookChapterService: IBookChapterService,
//   ) {}

//   async createChapter(req: Request, res: Response): Promise<void> {
//     if (!req.user) {
//       throw new UnauthorizedError('Authentication required');
//     }

//     const userId = new Types.ObjectId(req.user.id);
//     const bookObjectId = parseBookId(req.params.bookId);

//     const chapter = await this._bookChapterService.createChapter(
//       userId,
//       bookObjectId,
//       req.body as ICreateBookChapterDTO,
//     );

//     sendSuccessResponse(
//       res,
//       HttpStatusCode.CREATED,
//       'Book chapter created successfully.',
//       chapter,
//     );
//   }

//   async updateChapter(req: Request, res: Response): Promise<void> {
//     if (!req.user) {
//       throw new UnauthorizedError('Authentication required');
//     }

//     const userId = new Types.ObjectId(req.user.id);
//     const bookObjectId = parseBookId(req.params.bookId);

//     const chapterNumber = Number(req.params.chapterNumber);

//     if (!Number.isInteger(chapterNumber) || chapterNumber < 1) {
//       throw new BadRequestError('Invalid chapter number.');
//     }

//     const chapter = await this._bookChapterService.updateChapter(
//       userId,
//       bookObjectId,
//       chapterNumber,
//       req.body as IUpdateBookChapterDTO,
//     );

//     sendSuccessResponse(
//       res,
//       HttpStatusCode.OK,
//       'Book chapter updated successfully.',
//       chapter,
//     );
//   }

//   async getChaptersByBookId(
//     req: Request,
//     res: Response,
//   ): Promise<void> {
//     if (!req.user) {
//       throw new UnauthorizedError('Authentication required');
//     }

//     const userId = new Types.ObjectId(req.user.id);
//     const bookObjectId = parseBookId(req.params.bookId);

//     const chapters =
//       await this._bookChapterService.getChaptersByBookId(
//         userId,
//         bookObjectId,
//       );

//     sendSuccessResponse(
//       res,
//       HttpStatusCode.OK,
//       'Book chapters retrieved successfully.',
//       chapters,
//     );
//   }

//   async getChapterByNumber(
//     req: Request,
//     res: Response,
//   ): Promise<void> {
//     if (!req.user) {
//       throw new UnauthorizedError('Authentication required');
//     }

//     const userId = new Types.ObjectId(req.user.id);
//     const bookObjectId = parseBookId(req.params.bookId);

//     const parsedChapterNumber = Number(req.params.chapterNumber);

//     if (
//       !Number.isInteger(parsedChapterNumber) ||
//       parsedChapterNumber < 1
//     ) {
//       throw new BadRequestError('Invalid chapter number.');
//     }

//     const chapter =
//       await this._bookChapterService.getChapterByNumber(
//         userId,
//         bookObjectId,
//         parsedChapterNumber,
//       );

//     sendSuccessResponse(
//       res,
//       HttpStatusCode.OK,
//       'Book chapter retrieved successfully.',
//       chapter,
//     );
//   }

//   async generateChapterMediaUploadUrl(
//     req: Request,
//     res: Response,
//   ): Promise<void> {
//     if (!req.user) {
//       throw new UnauthorizedError('Authentication required');
//     }

//     const userId = new Types.ObjectId(req.user.id);
//     const bookObjectId = parseBookId(req.params.bookId);
//     const chapterNumber = Number(req.params.chapterNumber);

//     if (!Number.isInteger(chapterNumber) || chapterNumber < 1) {
//       throw new BadRequestError('Invalid chapter number.');
//     }

//     const result =
//       await this._bookChapterService.generateChapterMediaUploadUrl(
//         userId,
//         bookObjectId,
//         chapterNumber,
//         req.body as IGenerateChapterMediaUploadUrlDTO,
//       );

//     sendSuccessResponse(
//       res,
//       HttpStatusCode.OK,
//       'Chapter media upload URL generated successfully.',
//       result,
//     );
//   }

//   async completeChapterMediaUpload(
//     req: Request,
//     res: Response,
//   ): Promise<void> {
//     if (!req.user) {
//       throw new UnauthorizedError('Authentication required');
//     }

//     const userId = new Types.ObjectId(req.user.id);
//     const bookObjectId = parseBookId(req.params.bookId);
//     const chapterNumber = Number(req.params.chapterNumber);

//     if (!Number.isInteger(chapterNumber) || chapterNumber < 1) {
//       throw new BadRequestError('Invalid chapter number.');
//     }

//     const chapter =
//       await this._bookChapterService.completeChapterMediaUpload(
//         userId,
//         bookObjectId,
//         chapterNumber,
//         req.body as ICompleteChapterMediaUploadDTO,
//       );

//     sendSuccessResponse(
//       res,
//       HttpStatusCode.OK,
//       'Chapter media uploaded successfully.',
//       chapter,
//     );
//   }
// }
