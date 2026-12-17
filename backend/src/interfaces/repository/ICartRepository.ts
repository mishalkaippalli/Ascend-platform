import type { Types } from 'mongoose';

export interface ICartRepository {
  insertIfMissing(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<boolean>;

  findByUserId(
    userId: Types.ObjectId,
  ): Promise<{ bookId: Types.ObjectId; createdAt: Date }[]>;

  removeByUserAndBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<void>;
}
