import { model, Schema, type Types } from 'mongoose';

export interface IBookRatingReview {
  userId: Types.ObjectId;
  bookId: Types.ObjectId;
  rating: number;
  reviewText?: string;
  createdAt: Date;
  updatedAt: Date;
}

const bookRatingReviewSchema = new Schema<IBookRatingReview>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: Number.isInteger,
    },
    reviewText: { type: String, trim: true },
  },
  { timestamps: true },
);

bookRatingReviewSchema.index({ userId: 1, bookId: 1 }, { unique: true });
bookRatingReviewSchema.index({ bookId: 1 });

export const BookRatingReview = model<IBookRatingReview>(
  'BookRatingReview',
  bookRatingReviewSchema,
);
