import type { Types } from 'mongoose';

export interface IBookAccessRepository {
  findOwnedBookIds(
    userId: Types.ObjectId,
    bookIds: readonly Types.ObjectId[],
  ): Promise<Types.ObjectId[]>;
}
