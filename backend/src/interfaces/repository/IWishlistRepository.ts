import type { Types } from 'mongoose';

export interface IWishlistRepository {
  insertIfMissing(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<boolean>;

  findPageByUserId(
    userId: Types.ObjectId,
    page: number,
    limit: number,
  ): Promise<{
    items: { bookId: Types.ObjectId; createdAt: Date }[];
    total: number;
  }>;

  findSavedBookIds(
    userId: Types.ObjectId,
    bookIds: readonly Types.ObjectId[],
  ): Promise<Types.ObjectId[]>;

  removeByUserAndBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<void>;
}
