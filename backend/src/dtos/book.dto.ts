import type { BookStatus } from '../types/book.types';

export interface ICreateBookDTO {
  title: string;
  description: string;
  authorIds: string[];
  categoryIds: string[];

  // Publishers enter prices in rupees; the service converts them to paise.
  price: number;
  salePrice?: number;

  language: string;
  previewText: string;
}

export interface IUpdateBookDTO {
  title?: string;
  description?: string;
  authorIds?: string[];
  categoryIds?: string[];

  // Publishers enter prices in rupees.
  price?: number;
  salePrice?: number | null;

  language?: string;
  previewText?: string;
}

export interface ICreateBookResponseDTO {
  id: string;
  title: string;
  slug: string;
  status: BookStatus;
}

export interface IUpdateBookResponseDTO extends ICreateBookResponseDTO {
  salePrice: number | null;
  updatedAt: Date;
}

export interface ISubmitBookResponseDTO extends ICreateBookResponseDTO {
  submittedAt: Date | undefined;
  submissionCount: number;
}
