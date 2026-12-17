import { model, Schema, type Types } from 'mongoose';

interface ICartItem {
  userId: Types.ObjectId;
  bookId: Types.ObjectId;
  createdAt: Date;
}

const cartItemSchema = new Schema<ICartItem>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

cartItemSchema.index({ userId: 1, bookId: 1 }, { unique: true });

export const CartItem = model<ICartItem>('CartItem', cartItemSchema);
