import type { ClientSession, Types } from 'mongoose';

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

  removePurchasedBooks(
    userId: Types.ObjectId,
    bookIds: readonly Types.ObjectId[],
    session: ClientSession,
  ): Promise<void>;
}
