import { Types } from 'mongoose';
import type { ClientSession } from 'mongoose';
import type {
  IGetAdminBooksQueryDTO,
  IGetAdminBooksResultDTO,
} from '../../dtos/admin-book.dto';

import { IBaseRepository } from './IBaseRepository';
import { BookDocument, IBook } from '../../models/book/book.model';
import type { BookReviewDecision, BookStatus } from '../../types/book.types';

export interface IFindPublisherBooksOptions {
  page: number;
  limit: number;
  status?: BookStatus;
  search?: string;
  sortBy: 'createdAt' | 'updatedAt';
  sortOrder: 'asc' | 'desc';
}

export interface IPaginatedBooksResult {
  books: BookDocument[];
  total: number;
}

export interface IFindPublishedBooksOptions {
  page: number;
  limit: number;
  categoryId?: Types.ObjectId;
  search?: string;
  bookIds?: readonly Types.ObjectId[];
}

export interface IPublishedBookListRow {
  id: string;
  publisherId: string;
  slug: string;
  title: string;
  authorNames: string[];
  categories: { id: string; name: string }[];
  language: string | null;
  coverImageKey: string | null;
  priceInPaise: number;
  salePriceInPaise: number | null;
}

export type IPublishedBookDetailsRecord = Pick<
  IBook,
  | 'publisherId'
  | 'slug'
  | 'title'
  | 'description'
  | 'authorIds'
  | 'categoryIds'
  | 'language'
  | 'coverImage'
  | 'previewText'
  | 'promotionalVideo'
  | 'audioPreview'
  | 'priceInPaise'
  | 'salePriceInPaise'
> & { _id: Types.ObjectId };

export interface IBookRepository extends IBaseRepository<
  IBook,
  Partial<IBook>,
  Partial<IBook>
> {
  findBySlug(slug: string): Promise<BookDocument | null>;

  findPublishedBookBySlug(
    slug: string,
  ): Promise<IPublishedBookDetailsRecord | null>;

  findByPublisherId(publisherId: Types.ObjectId): Promise<BookDocument[]>;

  findByIdAndPublisherId(
    bookId: Types.ObjectId,
    publisherId: Types.ObjectId,
    session?: ClientSession,
  ): Promise<BookDocument | null>;
  updateByIdAndPublisherId(
    bookId: Types.ObjectId,
    publisherId: Types.ObjectId,
    allowedStatuses: readonly BookStatus[],
    fields: Partial<IBook>,
    removeSalePrice: boolean,
  ): Promise<BookDocument | null>;

  findByPublisherIdPaginated(
    publisherId: Types.ObjectId,
    options: IFindPublisherBooksOptions,
  ): Promise<IPaginatedBooksResult>;

  findAdminBooks(
    query: IGetAdminBooksQueryDTO,
  ): Promise<{ books: IGetAdminBooksResultDTO['books']; total: number }>;

  findPublishedBooks(
    options: IFindPublishedBooksOptions,
  ): Promise<{ books: IPublishedBookListRow[]; total: number }>;

  applyReviewDecision(
    bookId: Types.ObjectId,
    adminId: Types.ObjectId,
    submissionCount: number,
    decision: BookReviewDecision,
  ): Promise<BookDocument | null>;

  deleteByIdAndPublisherId(
    bookId: Types.ObjectId,
    publisherId: Types.ObjectId,
    allowedStatuses: readonly BookStatus[],
    session: ClientSession,
  ): Promise<BookDocument | null>;

  decrementChapterCountAndInvalidateChatbot(
    bookId: Types.ObjectId,
    publisherId: Types.ObjectId,
    session: ClientSession,
  ): Promise<BookDocument | null>;
}
