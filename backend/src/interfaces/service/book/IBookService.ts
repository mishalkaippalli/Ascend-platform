import type { Types } from 'mongoose';
import type {
  IAdminBookDetailsDTO,
  IGetAdminBooksQueryDTO,
  IGetAdminBooksResultDTO,
  IReviewBookDTO,
  IReviewBookResultDTO,
} from '../../../dtos/admin-book.dto';

import type {
  ICreateBookDTO,
  ICreateBookResponseDTO,
  ISubmitBookResponseDTO,
  IUpdateBookDTO,
  IUpdateBookResponseDTO,
} from '../../../dtos/book.dto';

import type {
  IGenerateBookAssetUploadUrlDTO,
  IGenerateBookAssetUploadUrlResponseDTO,
} from '../../../dtos/book-asset.dto';

import type {
  ICompleteBookAssetUploadDTO,
  ICompleteBookAssetUploadResponseDTO,
} from '../../../dtos/book-asset.dto';

import type {
  IGetPublishedBooksQueryDTO,
  IGetPublishedBooksResultDTO,
  IPublishedBookDetailsDTO,
  IPublishedBookListItemDTO,
} from '../../../dtos/public-book.dto';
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
  ): Promise<IUpdateBookResponseDTO>;

  submitBook(
    userId: Types.ObjectId,
    bookId: string,
  ): Promise<ISubmitBookResponseDTO>;

  getAdminBooks(
    query: IGetAdminBooksQueryDTO,
  ): Promise<IGetAdminBooksResultDTO>;

  getAdminBookDetails(bookId: string): Promise<IAdminBookDetailsDTO>;

  getPublishedBooks(
    query: IGetPublishedBooksQueryDTO,
  ): Promise<IGetPublishedBooksResultDTO>;

  getPublishedBookCardsByIds(
    bookIds: readonly Types.ObjectId[],
  ): Promise<IPublishedBookListItemDTO[]>;

  getPublishedBookCardsWithPricesByIds(
    bookIds: readonly Types.ObjectId[],
  ): Promise<{ book: IPublishedBookListItemDTO; unitPriceInPaise: number }[]>;

  getPublishedBookDetails(slug: string): Promise<IPublishedBookDetailsDTO>;

  reviewBook(
    adminId: Types.ObjectId,
    bookId: string,
    review: IReviewBookDTO,
  ): Promise<IReviewBookResultDTO>;

  getPublisherBooks(
    userId: Types.ObjectId,
    options: IGetPublisherBooksQueryDTO,
  ): Promise<IGetPublisherBooksResultDTO>;

  getPublisherBookDetails(
    userId: Types.ObjectId,
    bookId: string,
  ): Promise<IPublisherBookDetailsDTO>;
}
