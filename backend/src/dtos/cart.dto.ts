import type { IPublishedBookListItemDTO } from './public-book.dto';

export interface IAddedCartItemDTO {
  bookId: string;
  inCart: true;
}

export interface IGetCartResultDTO {
  items: {
    bookId: string;
    addedAt: string;
    book: IPublishedBookListItemDTO | null;
    unitPriceInPaise: number | null;
  }[];
  subtotalInPaise: number;
}
