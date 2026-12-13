import { AUTH_MESSAGES, BOOK_MESSAGES } from '../constants/messages';
import { Request, Response } from 'express';
import { Types } from 'mongoose';

import { HttpStatusCode } from '../constants/http-status-code';
import { ICreateBookDTO, IUpdateBookDTO } from '../dtos/book.dto';
import { UnauthorizedError } from '../errors/unauthorized.error';
import { IBookService } from '../interfaces/service/book/IBookService';
import { sendSuccessResponse } from '../utils/api-response.util';
import { BadRequestError } from '../errors/bad-request.error';

import type { IGetAdminBooksQueryDTO, IReviewBookDTO } from '../dtos/admin-book.dto';
import type {
  IGenerateBookAssetUploadUrlDTO,
  ICompleteBookAssetUploadDTO,
} from '../dtos/book-asset.dto.js';

import type { IGetPublishedBooksQueryDTO } from '../dtos/public-book.dto';
import type { IGetPublisherBooksQueryDTO } from '../dtos/publisher-book.dto';

export class BookController {
  constructor(private readonly _bookService: IBookService) {}

  async createBook(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const userId = new Types.ObjectId(req.user.id);

    const book = await this._bookService.createBook(
      userId,
      req.body as ICreateBookDTO,
    );
    sendSuccessResponse(
      res,
      HttpStatusCode.CREATED,
      'Book draft created successfully.',
      book,
    );
  }

  async updateBook(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookId = req.params.bookId;

    if (typeof bookId !== 'string') {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const updatedBook = await this._bookService.updateBook(
      userId,
      bookId,
      req.body as IUpdateBookDTO,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Book updated successfully.',
      updatedBook,
    );
  }

  async deleteBook(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const { bookId } = req.params;
    if (typeof bookId !== 'string' || !Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const result = await this._bookService.deleteBook(
      new Types.ObjectId(req.user.id),
      new Types.ObjectId(bookId),
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Book deleted successfully.',
      result,
    );
  }

  async generateAssetUploadUrl(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookId = req.params.bookId;

    if (typeof bookId !== 'string') {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const result = await this._bookService.generateAssetUploadUrl(
      userId,
      bookId,
      req.body as IGenerateBookAssetUploadUrlDTO,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Upload URL generated successfully.',
      result,
    );
  }

  async completeAssetUpload(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookId = req.params.bookId;

    if (typeof bookId !== 'string') {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const result = await this._bookService.completeAssetUpload(
      userId,
      bookId,
      req.body as ICompleteBookAssetUploadDTO,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Book asset upload completed successfully.',
      result,
    );
  }

  async submitBook(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookId = req.params.bookId;

    if (typeof bookId !== 'string') {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const submittedBook = await this._bookService.submitBook(
      userId,
      bookId,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Book submitted for verification successfully.',
      submittedBook,
    );
  }

  async getPublishedBooks(_req: Request, res: Response): Promise<void> {
    const { page, limit } = res.locals
      .validatedQuery as IGetPublishedBooksQueryDTO;
    const result = await this._bookService.getPublishedBooks(page, limit);

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Published books retrieved successfully.',
      result,
    );
  }

  async getPublishedBookDetails(req: Request, res: Response): Promise<void> {
    const { slug } = req.params;

    if (typeof slug !== 'string' || !/^[a-z0-9-]+$/.test(slug)) {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_SLUG);
    }

    const book = await this._bookService.getPublishedBookDetails(slug);

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Published book retrieved successfully.',
      book,
    );
  }

  async getAdminBooks(_req: Request, res: Response): Promise<void> {
    const query = res.locals.validatedQuery as IGetAdminBooksQueryDTO;
    const result = await this._bookService.getAdminBooks(query);

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Admin books retrieved successfully.',
      result,
    );
  }

  async getAdminBookDetails(req: Request, res: Response): Promise<void> {
    const { bookId } = req.params;
    if (typeof bookId !== 'string') {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const result = await this._bookService.getAdminBookDetails(bookId);

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Admin book details retrieved successfully.',
      result,
    );
  }

  async reviewBook(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const { bookId } = req.params;
    if (typeof bookId !== 'string') {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const result = await this._bookService.reviewBook(
      new Types.ObjectId(req.user.id),
      bookId,
      req.body as IReviewBookDTO,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Book review decision saved.',
      result,
    );
  }

  async getPublisherBooks(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const userId = new Types.ObjectId(req.user.id);

    const options = res.locals
      .validatedQuery as IGetPublisherBooksQueryDTO;

    const result = await this._bookService.getPublisherBooks(
      userId,
      options,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Publisher books retrieved successfully.',
      result,
    );
  }

  async getPublisherBookDetails(
    req: Request,
    res: Response,
  ): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookId = req.params.bookId;

    if (typeof bookId !== 'string') {
      throw new BadRequestError(BOOK_MESSAGES.INVALID_ID);
    }

    const book = await this._bookService.getPublisherBookDetails(
      userId,
      bookId,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Publisher book details retrieved successfully.',
      book,
    );
  }
}
