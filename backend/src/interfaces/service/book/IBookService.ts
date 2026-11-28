import type { Types } from 'mongoose';

import type {
  ICreateBookDTO,
  ICreateBookResponseDTO,
} from '../../../dtos/book.dto';

export interface IBookService {
  createBook(
    userId: Types.ObjectId,
    data: ICreateBookDTO,
  ): Promise<ICreateBookResponseDTO>;
}
