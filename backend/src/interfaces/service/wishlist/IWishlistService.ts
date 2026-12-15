import type {
  IGetWishlistResultDTO,
  ISavedWishlistItemDTO,
  IWishlistStatusDTO,
} from '../../../dtos/wishlist.dto';

export interface IWishlistService {
  getWishlist(
    userId: string,
    page: number,
    limit: number,
  ): Promise<IGetWishlistResultDTO>;

  getWishlistStatus(
    userId: string,
    bookIds: readonly string[],
  ): Promise<IWishlistStatusDTO>;

  saveBook(
    userId: string,
    bookId: string,
  ): Promise<{ item: ISavedWishlistItemDTO; created: boolean }>;

  removeBook(userId: string, bookId: string): Promise<void>;
}
