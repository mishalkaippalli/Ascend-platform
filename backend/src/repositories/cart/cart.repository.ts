import { mongo, type ClientSession, type Types } from 'mongoose';

import type { ICartRepository } from '../../interfaces/repository/ICartRepository';
import { CartItem } from '../../models/cart/cart-item.model';

export class CartRepository implements ICartRepository {
  async insertIfMissing(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<boolean> {
    try {
      const result = await CartItem.updateOne(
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

  async findByUserId(
    userId: Types.ObjectId,
  ): Promise<{ bookId: Types.ObjectId; createdAt: Date }[]> {
    return CartItem.find({ userId })
      .sort({ createdAt: -1, _id: -1 })
      .select({ _id: 0, bookId: 1, createdAt: 1 })
      .lean()
      .exec();
  }

  async removeByUserAndBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<void> {
    await CartItem.deleteOne({ userId, bookId }).exec();
  }

  async removePurchasedBooks(
    userId: Types.ObjectId,
    bookIds: readonly Types.ObjectId[],
    session: ClientSession,
  ): Promise<void> {
    await CartItem.deleteMany(
      {
        userId,
        bookId: { $in: bookIds },
      },
      { session },
    ).exec();
  }
}
