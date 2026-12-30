import { model, Schema, type Types } from 'mongoose';

interface IReadingProgress {
  userId: Types.ObjectId;
  bookId: Types.ObjectId;
  completedChapterIds: Types.ObjectId[];
  lastOpenedChapterId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const readingProgressSchema = new Schema<IReadingProgress>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
    completedChapterIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'BookChapter' }],
      default: [],
    },
    lastOpenedChapterId: { type: Schema.Types.ObjectId, ref: 'BookChapter' },
  },
  { timestamps: true },
);

readingProgressSchema.index({ userId: 1, bookId: 1 }, { unique: true });

export const ReadingProgress = model<IReadingProgress>(
  'ReadingProgress',
  readingProgressSchema,
);
