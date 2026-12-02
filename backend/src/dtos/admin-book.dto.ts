import type { BookReviewDecision, BookStatus } from '../types/book.types';
import type { BookChapterOverviewDTO } from './book-chapter.dto';
import type { IPublisherBookDetailsDTO } from './publisher-book.dto';

export type AdminBookStatus = Exclude<BookStatus, BookStatus.DRAFT>;

export interface IGetAdminBooksQueryDTO {
  page: number;
  limit: number;
  status: AdminBookStatus;
  search?: string;
}

export interface IGetAdminBooksResultDTO {
  books: {
    id: string;
    title: string;
    status: AdminBookStatus;
    submittedAt: Date | null;
    publisher: {
      id: string;
      name: string | null;
    };
  }[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface IAdminBookDetailsDTO
  extends Omit<IPublisherBookDetailsDTO, 'status'> {
  status: AdminBookStatus;
  publisher: IGetAdminBooksResultDTO['books'][number]['publisher'];
  authors: { id: string; name: string }[];
  categories: { id: string; name: string }[];
  chapters: BookChapterOverviewDTO[];
  reviewedBy: string | null;
  reviewerName: string | null;
}

export type IReviewBookDTO = BookReviewDecision & { submissionCount: number };

export interface IReviewBookResultDTO {
  id: string;
  status: BookStatus;
  submissionCount: number;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  rejectionReason: string | null;
  publishedAt: Date | null;
}
