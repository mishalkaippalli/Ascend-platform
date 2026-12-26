import type { ClientSession, Types } from 'mongoose';

export interface IBookAccessRepository {
  findPageByUserId(
    userId: Types.ObjectId,
    page: number,
    limit: number,
  ): Promise<{
    entries: { bookId: Types.ObjectId; createdAt: Date }[];
    total: number;
  }>;

  findOwnedBookIds(
    userId: Types.ObjectId,
    bookIds: readonly Types.ObjectId[],
  ): Promise<Types.ObjectId[]>;

  grantAccess(
    userId: Types.ObjectId,
    bookIds: readonly Types.ObjectId[],
    orderId: Types.ObjectId,
    session: ClientSession,
  ): Promise<void>;
}
