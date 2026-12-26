import type {
  IGetPublishedBooksResultDTO,
  IPublishedBookListItemDTO,
} from './public-book.dto';

export interface IGetMyBooksResultDTO {
  items: {
    bookId: string;
    accessGrantedAt: string;
    book: Pick<
      IPublishedBookListItemDTO,
      'title' | 'authorNames' | 'coverImageUrl'
    > | null;
  }[];
  pagination: IGetPublishedBooksResultDTO['pagination'];
}
