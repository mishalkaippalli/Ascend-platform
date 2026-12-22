import type { ClientSession, Types } from 'mongoose';

import type { IBookAccessRepository } from '../../interfaces/repository/IBookAccessRepository';
import { BookAccess } from '../../models/book-access/book-access.model';

export class BookAccessRepository implements IBookAccessRepository {
  async findOwnedBookIds(
    userId: Types.ObjectId,
    bookIds: readonly Types.ObjectId[],
  ): Promise<Types.ObjectId[]> {
    if (bookIds.length === 0) return [];

    return BookAccess.distinct('bookId', {
      userId,
      bookId: { $in: bookIds },
    }).exec();
  }

  async grantAccess(
    userId: Types.ObjectId,
    bookIds: readonly Types.ObjectId[],
    orderId: Types.ObjectId,
    session: ClientSession,
  ): Promise<void> {
    if (bookIds.length === 0) return;

    await BookAccess.bulkWrite(
      bookIds.map((bookId) => ({
        updateOne: {
          filter: { userId, bookId },
          update: {
            $setOnInsert: { userId, bookId, orderId },
          },
          upsert: true,
        },
      })),
      { session },
    );
  }
}
