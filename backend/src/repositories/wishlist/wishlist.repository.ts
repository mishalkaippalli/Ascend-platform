import { mongo, type Types } from 'mongoose';

import type { IWishlistRepository } from '../../interfaces/repository/IWishlistRepository';
import { WishlistItem } from '../../models/wishlist/wishlist-item.model';

export class WishlistRepository implements IWishlistRepository {
  async insertIfMissing(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<boolean> {
    try {
      const result = await WishlistItem.updateOne(
        { userId, bookId },
        { $setOnInsert: { userId, bookId } },
        { upsert: true },
      );
      return result.upsertedCount === 1;
    } catch (error) {
      if (
        error instanceof mongo.MongoServerError &&
        error.code === 11000 &&
        error.keyPattern?.userId === 1 &&
        error.keyPattern?.bookId === 1
      ) {
        return false;
      }
      throw error;
    }
  }

  async findPageByUserId(userId: Types.ObjectId, page: number, limit: number) {
    const skip = Math.min((page - 1) * limit, Number.MAX_SAFE_INTEGER);
    const [result] = await WishlistItem.aggregate<{
      items: { bookId: Types.ObjectId; createdAt: Date }[];
      count: { total: number }[];
    }>([
      { $match: { userId } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $facet: {
          items: [
            { $skip: skip },
            { $limit: limit },
            { $project: { _id: 0, bookId: 1, createdAt: 1 } },
          ],
          count: [{ $count: 'total' }],
        },
      },
    ]).exec();

    return {
      items: result?.items ?? [],
      total: result?.count[0]?.total ?? 0,
    };
  }

  async findSavedBookIds(
    userId: Types.ObjectId,
    bookIds: readonly Types.ObjectId[],
  ): Promise<Types.ObjectId[]> {
    if (bookIds.length === 0) return [];

    const items = await WishlistItem.find({
      userId,
      bookId: { $in: bookIds },
    })
      .select({ _id: 0, bookId: 1 })
      .lean()
      .exec();

    return items.map(({ bookId }) => bookId);
  }

  async removeByUserAndBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<void> {
    await WishlistItem.deleteOne({ userId, bookId }).exec();
  }
}
