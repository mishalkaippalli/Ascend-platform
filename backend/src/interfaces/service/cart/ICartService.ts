import type {
  IAddedCartItemDTO,
  IGetCartResultDTO,
} from '../../../dtos/cart.dto';

export interface ICartService {
  getCart(userId: string): Promise<IGetCartResultDTO>;

  addBook(
    userId: string,
    bookId: string,
  ): Promise<{ item: IAddedCartItemDTO; created: boolean }>;

  removeBook(userId: string, bookId: string): Promise<void>;
}
