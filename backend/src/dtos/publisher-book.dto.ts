import { BookStatus } from '../types/book.types';

export interface IGetPublisherBooksQueryDTO {
  page: number;
  limit: number;
  status?: BookStatus;
  search?: string;
  sortBy: 'createdAt' | 'updatedAt';
  sortOrder: 'asc' | 'desc';
}

// Represents one book returned by the publisher book-listing API.
export interface IPublisherBookListItemDTO {
  id: string;
  title: string;
  slug: string;
  status: BookStatus;

  coverImage: {
    url: string;
  } | null;

  price: number;
  salePrice: number | null;
  totalChapters: number;

  createdAt: Date;
  updatedAt: Date;
  submittedAt: Date | null;
}

// Represents the result returned by BookService.
export interface IGetPublisherBooksResultDTO {
  books: IPublisherBookListItemDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface IPublisherBookDetailsDTO {
  id: string;
  title: string;
  slug: string;
  description: string;

  authorIds: string[];
  categoryIds: string[];

  coverImage: {
    url: string;
  } | null;

  promotionalVideo: {
    url: string;
    durationSeconds: number;
  } | null;

  audioPreview: {
    url: string;
    durationSeconds: number;
  } | null;

  previewText: string;

  price: number;
  salePrice: number | null;
  language: string;

  status: BookStatus;
  totalChapters: number;

  submissionCount: number;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  rejectionReason: string | null;
  publishedAt: Date | null;

  createdAt: Date;
  updatedAt: Date;
}