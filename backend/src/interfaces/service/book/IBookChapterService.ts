import { Types } from 'mongoose';

import type {
  BookChapterOverviewDTO,
  ICreateBookChapterDTO,
  IUpdateBookChapterDTO,
  ICompleteChapterMediaUploadDTO,
  IGenerateChapterMediaUploadUrlDTO,
  IGenerateChapterMediaUploadUrlResponseDTO
} from '../../../dtos/book-chapter.dto';

import type { BookChapterDocument } from '../../../models/book/book-chapter.model';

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

  getChaptersByBookId(
    bookId: Types.ObjectId,
  ): Promise<BookChapterOverviewDTO[]>;

  getChapterByNumber(
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<BookChapterDocument>;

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