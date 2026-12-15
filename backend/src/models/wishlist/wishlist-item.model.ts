import { model, Schema, type Types } from 'mongoose';

interface IWishlistItem {
  userId: Types.ObjectId;
  bookId: Types.ObjectId;
  createdAt: Date;
}

const wishlistItemSchema = new Schema<IWishlistItem>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

wishlistItemSchema.index({ userId: 1, bookId: 1 }, { unique: true });

export const WishlistItem = model<IWishlistItem>(
  'WishlistItem',
  wishlistItemSchema,
);
