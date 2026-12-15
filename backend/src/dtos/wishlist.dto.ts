import type {
  IGetPublishedBooksResultDTO,
  IPublishedBookListItemDTO,
} from './public-book.dto';

export interface ISavedWishlistItemDTO {
  bookId: string;
  saved: true;
}

export interface IGetWishlistResultDTO {
  items: {
    bookId: string;
    savedAt: string;
    book: IPublishedBookListItemDTO | null;
  }[];
  pagination: IGetPublishedBooksResultDTO['pagination'];
}

export interface IWishlistStatusDTO {
  savedBookIds: string[];
}
