import { Request, Response } from 'express';
import { Types } from 'mongoose';

import { HttpStatusCode } from '../constants/http-status-code';
import { ICreateBookDTO, IUpdateBookDTO } from '../dtos/book.dto';
import { UnauthorizedError } from '../errors/unauthorized.error';
import { IBookService } from '../interfaces/service/book/IBookService';
import { sendSuccessResponse } from '../utils/api-response.util';
import { BadRequestError } from '../errors/bad-request.error';

import type {
  IGenerateBookAssetUploadUrlDTO,
  ICompleteBookAssetUploadDTO,
} from '../dtos/book-asset.dto.js';

import type { IGetPublisherBooksQueryDTO } from '../dtos/publisher-book.dto';

//mapping has top be done in service layer
export class BookController {
  constructor(private readonly _bookService: IBookService) {}

  async createBook(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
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
      {
        id: book._id.toString(),
        title: book.title,
        slug: book.slug,
        status: book.status,
      },
    );
  }

  async updateBook(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookId = req.params.bookId;

    if (typeof bookId !== 'string') {
      throw new BadRequestError('Invalid book ID.');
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
      {
        id: updatedBook._id.toString(),
        title: updatedBook.title,
        slug: updatedBook.slug,
        status: updatedBook.status,
        updatedAt: updatedBook.updatedAt,
      },
    );
  }

  async deleteBook(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const { bookId } = req.params;
    if (typeof bookId !== 'string' || !Types.ObjectId.isValid(bookId)) {
      throw new BadRequestError('Invalid book ID.');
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
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookId = req.params.bookId;

    if (typeof bookId !== 'string') {
      throw new BadRequestError('Invalid book ID.');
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
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookId = req.params.bookId;

    if (typeof bookId !== 'string') {
      throw new BadRequestError('Invalid book ID.');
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
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookId = req.params.bookId;

    if (typeof bookId !== 'string') {
      throw new BadRequestError('Invalid book ID.');
    }

    const submittedBook = await this._bookService.submitBook(
      userId,
      bookId,
    );

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Book submitted for verification successfully.',
      {
        id: submittedBook._id.toString(),
        title: submittedBook.title,
        slug: submittedBook.slug,
        status: submittedBook.status,
        submittedAt: submittedBook.submittedAt,
        submissionCount: submittedBook.submissionCount,
      },
    );
  }

  async getPublisherBooks(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);

    const options = res.locals
      .validatedQuery as IGetPublisherBooksQueryDTO;

    const result = await this._bookService.getPublisherBooks(
      userId,
      options,
    );

    const totalPages = Math.ceil(result.total / options.limit);

    sendSuccessResponse(
      res,
      HttpStatusCode.OK,
      'Publisher books retrieved successfully.',
      {
        books: result.books,
        pagination: {
          page: options.page,
          limit: options.limit,
          total: result.total,
          totalPages,
        },
      },
    );
  }

  async getPublisherBookDetails(
    req: Request,
    res: Response,
  ): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const userId = new Types.ObjectId(req.user.id);
    const bookId = req.params.bookId;

    if (typeof bookId !== 'string') {
      throw new BadRequestError('Invalid book ID.');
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
