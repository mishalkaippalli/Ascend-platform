import { model, Schema, type Types } from 'mongoose';

interface IChapterReadingPosition {
  userId: Types.ObjectId;
  bookId: Types.ObjectId;
  chapterId: Types.ObjectId;
  textCharacterOffset?: number;
  textParagraphIndex?: number;
  audioSeconds?: number;
  videoSeconds?: number;
  createdAt: Date;
  updatedAt: Date;
}

const chapterReadingPositionSchema = new Schema<IChapterReadingPosition>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
    chapterId: {
      type: Schema.Types.ObjectId,
      ref: 'BookChapter',
      required: true,
    },
    textCharacterOffset: {
      type: Number,
      min: 0,
      validate: Number.isSafeInteger,
    },
    textParagraphIndex: {
      type: Number,
      min: 0,
      validate: Number.isSafeInteger,
    },
    audioSeconds: {
      type: Number,
      min: 0,
      validate: Number.isFinite,
    },
    videoSeconds: {
      type: Number,
      min: 0,
      validate: Number.isFinite,
    },
  },
  { timestamps: true },
);

chapterReadingPositionSchema.index(
  { userId: 1, bookId: 1, chapterId: 1 },
  { unique: true },
);

export const ChapterReadingPosition = model<IChapterReadingPosition>(
  'ChapterReadingPosition',
  chapterReadingPositionSchema,
);
