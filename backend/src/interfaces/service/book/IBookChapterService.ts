import { Types } from 'mongoose';

import type {
  BookChapterOverviewDTO,
  ICreateBookChapterDTO,
  IUpdateBookChapterDTO,
  ICompleteChapterMediaUploadDTO,
  IGenerateChapterMediaUploadUrlDTO,
  IGenerateChapterMediaUploadUrlResponseDTO,
  IBookChapterDetailsDTO,
} from '../../../dtos/book-chapter.dto';

import type { BookChapterDocument } from '../../../models/book/book-chapter.model';

export interface IDeleteChapterResult {
  bookId: string;
  chapterNumber: number;
  totalChapters: number;
  mediaCleanup: 'scheduled' | 'not_required';
}

export interface IBookChapterService {
  createChapter(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    data: ICreateBookChapterDTO,
  ): Promise<BookChapterDocument>;

  updateChapter(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    data: IUpdateBookChapterDTO,
  ): Promise<BookChapterDocument>;

  deleteChapter(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IDeleteChapterResult>;

  getChaptersByBookId(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<BookChapterOverviewDTO[]>;

  getChapterByNumber(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IBookChapterDetailsDTO>;

  getAdminChapterByNumber(
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IBookChapterDetailsDTO>;

  generateChapterMediaUploadUrl(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    data: IGenerateChapterMediaUploadUrlDTO,
  ): Promise<IGenerateChapterMediaUploadUrlResponseDTO>;

  completeChapterMediaUpload(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    data: ICompleteChapterMediaUploadDTO,
  ): Promise<BookChapterDocument>;
}
