import type { Types } from 'mongoose';

import type { ICreateBookDTO, ICreateBookResponseDTO, IUpdateBookDTO } from '../../../dtos/book.dto';

import type {
  IGenerateBookAssetUploadUrlDTO,
  IGenerateBookAssetUploadUrlResponseDTO,
} from '../../../dtos/book-asset.dto';

import type { BookDocument } from '../../../models/book/book.model';

import type {
  ICompleteBookAssetUploadDTO,
  ICompleteBookAssetUploadResponseDTO,
} from '../../../dtos/book-asset.dto';

import type {
  IGetPublisherBooksQueryDTO,
  IGetPublisherBooksResultDTO,
  IPublisherBookDetailsDTO,
} from '../../../dtos/publisher-book.dto';

export interface IDeleteBookResult {
  bookId: string;
  deletedChapterCount: number;
  mediaCleanup: 'scheduled' | 'not_required';
}

export interface IBookService {
  deleteBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<IDeleteBookResult>;

  createBook(
    userId: Types.ObjectId,
    data: ICreateBookDTO,
  ): Promise<ICreateBookResponseDTO>;

  generateAssetUploadUrl(
    userId: Types.ObjectId,
    bookId: string,
    dto: IGenerateBookAssetUploadUrlDTO,
  ): Promise<IGenerateBookAssetUploadUrlResponseDTO>;

  completeAssetUpload(
    userId: Types.ObjectId,
    bookId: string,
    dto: ICompleteBookAssetUploadDTO,
  ): Promise<ICompleteBookAssetUploadResponseDTO>;

  updateBook(
    userId: Types.ObjectId,
    bookId: string,
    data: IUpdateBookDTO,
  ): Promise<BookDocument>;

  submitBook(
    userId: Types.ObjectId,
    bookId: string,
  ): Promise<BookDocument>;

  getPublisherBooks(
    userId: Types.ObjectId,
    options: IGetPublisherBooksQueryDTO,
  ): Promise<IGetPublisherBooksResultDTO>;

  getPublisherBookDetails(
    userId: Types.ObjectId,
    bookId: string,
  ): Promise<IPublisherBookDetailsDTO>;
}
