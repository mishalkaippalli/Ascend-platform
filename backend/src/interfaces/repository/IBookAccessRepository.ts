import type { ClientSession, Types } from 'mongoose';

export interface IBookAccessRepository {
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
