import { model, Schema, type Types } from 'mongoose';

interface IBookAccess {
  userId: Types.ObjectId;
  bookId: Types.ObjectId;
  orderId: Types.ObjectId;
  createdAt: Date;
}

const bookAccessSchema = new Schema<IBookAccess>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

bookAccessSchema.index({ userId: 1, bookId: 1 }, { unique: true });

export const BookAccess = model<IBookAccess>('BookAccess', bookAccessSchema);
