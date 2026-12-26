import type { ClientSession, Types } from 'mongoose';

import type { IBookAccessRepository } from '../../interfaces/repository/IBookAccessRepository';
import { BookAccess } from '../../models/book-access/book-access.model';

export class BookAccessRepository implements IBookAccessRepository {
  async findPageByUserId(userId: Types.ObjectId, page: number, limit: number) {
    const skip = Math.min((page - 1) * limit, Number.MAX_SAFE_INTEGER);
    const [result] = await BookAccess.aggregate<{
      entries: { bookId: Types.ObjectId; createdAt: Date }[];
      count: { total: number }[];
    }>([
      { $match: { userId } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $facet: {
          entries: [
            { $skip: skip },
            { $limit: limit },
            { $project: { _id: 0, bookId: 1, createdAt: 1 } },
          ],
          count: [{ $count: 'total' }],
        },
      },
    ]).exec();

    return {
      entries: result?.entries ?? [],
      total: result?.count[0]?.total ?? 0,
    };
  }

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
