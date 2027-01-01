import type { IBookRatingSummaryDTO } from './book-rating-review.dto';

export interface IGetPublishedBooksQueryDTO {
  page: number;
  limit: number;
  categoryId?: string;
  search?: string;
}

// Fields shared by the public homepage and Explore book cards.
export interface IPublishedBookListItemDTO {
  ratingSummary: IBookRatingSummaryDTO;
  id: string;
  slug: string;
  title: string;
  authorNames: string[];
  categories: { id: string; name: string }[];
  language: string | null;
  coverImageUrl: string | null;
  price: number;
  salePrice: number | null;
}

export interface IGetPublishedBooksResultDTO {
  books: IPublishedBookListItemDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface IPublishedBookDetailsDTO {
  ratingSummary: IBookRatingSummaryDTO;
  id: string;
  slug: string;
  title: string;
  description: string;
  publisherName: string | null;
  authorNames: string[];
  categories: { id: string; name: string }[];
  language: string | null;
  coverImageUrl: string | null;
  price: number;
  salePrice: number | null;
  previewText: string;
  promotionalVideo: { url: string; durationSeconds: number } | null;
  audioPreview: { url: string; durationSeconds: number } | null;
  totalChapters: number;
  // Chapter metadata for the public table of contents.
  chapters: {
    chapterNumber: number;
    title: string;
    summary?: string;
    formats: { text: boolean; audio: boolean; video: boolean };
  }[];
}
