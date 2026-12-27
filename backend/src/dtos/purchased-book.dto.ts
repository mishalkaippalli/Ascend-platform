import type {
  IPublishedBookDetailsDTO,
  IPublishedBookListItemDTO,
} from './public-book.dto';

export interface IPurchasedBookOverviewDTO extends Pick<
  IPublishedBookListItemDTO,
  'title' | 'authorNames' | 'coverImageUrl'
> {
  bookId: string;
  chapters: IPublishedBookDetailsDTO['chapters'];
}
