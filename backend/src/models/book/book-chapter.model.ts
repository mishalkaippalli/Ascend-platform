import { BOOK_CHAPTER_MESSAGES } from '../../constants/messages';
import { HydratedDocument, Schema, model, Types } from 'mongoose';

interface IChapterMediaAsset {
  key: string;
  contentType: string;
  contentLength: number;
  durationSeconds: number;
}

interface IChapterMedia {
  audio?: IChapterMediaAsset;
  video?: IChapterMediaAsset;
}

export interface IBookChapter {
  bookId: Types.ObjectId;
  chapterNumber: number;
  title: string;
  summary?: string;
  readingContent: string;
  media?: IChapterMedia;
  createdAt: Date;
  updatedAt: Date;
}

const chapterMediaAssetSchema = new Schema<IChapterMediaAsset>(
  {
    key: {
      type: String,
      required: true,
      trim: true,
    },

    contentType: {
      type: String,
      required: true,
      trim: true,
    },

    contentLength: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: (value: number) =>
          Number.isInteger(value) && value > 0,
        message: 'Media content length must be a positive integer.',
      },
    },

    durationSeconds: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: (value: number) =>
          Number.isInteger(value) && value > 0,
        message: 'Media duration must be a positive integer.',
      },
    },
  },
  { _id: false },
);

const chapterMediaSchema = new Schema<IChapterMedia>(
  {
    audio: {
      type: chapterMediaAssetSchema,
      required: false,
    },
    video: {
      type: chapterMediaAssetSchema,
      required: false,
    },
  },
  { _id: false },
);

const bookChapterSchema = new Schema<IBookChapter>(
  {
    bookId: {
      type: Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    chapterNumber: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: (value: number) =>
          Number.isInteger(value) && value > 0,
        message: BOOK_CHAPTER_MESSAGES.NUMBER_MUST_BE_POSITIVE_INTEGER,
      },
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    summary: {
      type: String,
      trim: true,
    },
    readingContent: {
      type: String,
      required: true,
      trim: true,
    },
    media: {
      type: chapterMediaSchema,
      required: false,
    },
  },
  { timestamps: true },
);

// A book cannot have duplicate chapter numbers.
bookChapterSchema.index(
  { bookId: 1, chapterNumber: 1 },
  { unique: true },
);

export type BookChapterDocument = HydratedDocument<IBookChapter>;

export const BookChapter = model<IBookChapter>(
  'BookChapter',
  bookChapterSchema,
);
