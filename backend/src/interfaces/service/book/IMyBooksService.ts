import type { IGetMyBooksResultDTO } from '../../../dtos/my-books.dto';

export interface IMyBooksService {
  getMyBooks(
    userId: string,
    page: number,
    limit: number,
  ): Promise<IGetMyBooksResultDTO>;
}
