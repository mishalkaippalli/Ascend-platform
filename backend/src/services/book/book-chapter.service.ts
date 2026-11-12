import { Types } from 'mongoose';

import { randomUUID } from 'node:crypto';

import { IBookChapterRepository } from '../../interfaces/repository/IBookChapterRepository';
import { IBookRepository } from '../../interfaces/repository/IBookRepository';
import { IPublisherRepository } from '../../interfaces/repository/IPublisherRepository';

import { IBookChapterService } from '../../interfaces/service/book/IBookChapterService';

import type { BookChapterDocument } from '../../models/book/book-chapter.model';
import type { BookDocument } from '../../models/book/book.model';

import { BookStatus, ChatbotIndexingStatus } from '../../types/book.types';
import { PublisherVerificationStatus } from '../../types/publisher.types';

import { BadRequestError } from '../../errors/bad-request.error';
import { ForbiddenError } from '../../errors/forbidden.error';
import { NotFoundError } from '../../errors/not-found.error';

import type { IStorageService } from '../../interfaces/service/storage/IStorageService';

import type {
  ChapterMediaType,
  IGenerateChapterMediaUploadUrlDTO,
  IGenerateChapterMediaUploadUrlResponseDTO,
  ICompleteChapterMediaUploadDTO,
  BookChapterOverviewDTO,
  ICreateBookChapterDTO,
  IUpdateBookChapterDTO,
} from '../../dtos/book-chapter.dto';

const CHAPTER_MEDIA_CONFIG = {
  audio: {
    contentType: 'audio/mpeg',
    extension: 'mp3',
  },
  video: {
    contentType: 'video/mp4',
    extension: 'mp4',
  },
} satisfies Record<
  ChapterMediaType,
  { contentType: string; extension: string }
>;

const UPLOAD_URL_EXPIRES_IN = 300;

export class BookChapterService implements IBookChapterService {
  constructor(
    private readonly _bookChapterRepository: IBookChapterRepository,
    private readonly _bookRepository: IBookRepository,
    private readonly _publisherRepository: IPublisherRepository,
    private readonly _storageService: IStorageService,
  ) {}

  // Checks whether the publisher owns the book
  // and whether the book is in an editable state.
  private async getEditableBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<BookDocument> {
    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError('Publisher profile not found.');
    }

    if (
      publisher.verification.status !== PublisherVerificationStatus.APPROVED
    ) {
      throw new ForbiddenError(
        'Your publisher account must be approved before managing chapters.',
      );
    }

    const book = await this._bookRepository.findByIdAndPublisherId(
      bookId,
      publisher._id,
    );

    if (!book) {
      throw new NotFoundError('Book not found.');
    }

    const editableStatuses: BookStatus[] = [
      BookStatus.DRAFT,
      BookStatus.REJECTED,
    ];

    if (!editableStatuses.includes(book.status)) {
      throw new ForbiddenError(
        'Chapters can only be modified while the book is in draft or rejected status.',
      );
    }

    return book;
  }

  // Updates book metadata whenever its chapter content changes.
  // This provides the foundation for future RAG indexing.
  private async updateBookContentMetadata(
    book: BookDocument,
    incrementChapterCount = false,
  ): Promise<void> {
    if (incrementChapterCount) {
      book.totalChapters += 1;
    }

    book.aiChatbot.contentVersion += 1;
    book.aiChatbot.indexingStatus = ChatbotIndexingStatus.PENDING;

    await book.save();
  }

  async createChapter(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    data: ICreateBookChapterDTO,
  ): Promise<BookChapterDocument> {
    const book = await this.getEditableBook(userId, bookId);

    const existingChapter =
      await this._bookChapterRepository.findByBookIdAndChapterNumber(
        book._id,
        data.chapterNumber,
      );

    if (existingChapter) {
      throw new BadRequestError(
        `Chapter ${data.chapterNumber} already exists.`,
      );
    }

    let chapter: BookChapterDocument;

    try {
      chapter = await this._bookChapterRepository.create({
        bookId: book._id,
        chapterNumber: data.chapterNumber,
        title: data.title,
        ...(data.summary !== undefined
          ? { summary: data.summary }
          : {}),
        readingContent: data.readingContent,
      });
    } catch (error) {

      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new BadRequestError(
          `Chapter ${data.chapterNumber} already exists.`,
        );
      }

      throw error;
    }

    // Update the book's chapter count and RAG-related metadata.
    await this.updateBookContentMetadata(book, true);

    return chapter;
  }

  // Updates an existing chapter.
  async updateChapter(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    data: IUpdateBookChapterDTO,
  ): Promise<BookChapterDocument> {
    const book = await this.getEditableBook(userId, bookId);

    const chapter =
      await this._bookChapterRepository.findByBookIdAndChapterNumber(
        book._id,
        chapterNumber,
      );

    if (!chapter) {
      throw new NotFoundError('Chapter not found.');
    }

    const updatedChapter = await this._bookChapterRepository.updateById(
      chapter._id,
      data,
    );

    if (!updatedChapter) {
      throw new NotFoundError('Chapter not found.');
    }

    // Increment the content version and mark indexing as pending.
    await this.updateBookContentMetadata(book);

    return updatedChapter;
  }

  // Retrieves the chapter overview for a book.
  async getChaptersByBookId(
    bookId: Types.ObjectId,
  ): Promise<BookChapterOverviewDTO[]> {
    const chapters = await this._bookChapterRepository.findByBookId(bookId);

    return chapters.map((chapter) => ({
      id: chapter._id.toString(),
      chapterNumber: chapter.chapterNumber,
      title: chapter.title,
      ...(chapter.summary !== undefined
        ? { summary: chapter.summary }
        : {}),
    }));
  }

  // Retrieves the complete content of a specific chapter.
  async getChapterByNumber(
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<BookChapterDocument> {
    const chapter =
      await this._bookChapterRepository.findByBookIdAndChapterNumber(
        bookId,
        chapterNumber,
      );

    if (!chapter) {
      throw new NotFoundError('Chapter not found.');
    }

    return chapter;
  }

  async generateChapterMediaUploadUrl(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    data: IGenerateChapterMediaUploadUrlDTO,
  ): Promise<IGenerateChapterMediaUploadUrlResponseDTO> {
    const book = await this.getEditableBook(userId, bookId);

    const chapter =
      await this._bookChapterRepository.findByBookIdAndChapterNumber(
        book._id,
        chapterNumber,
      );

    if (!chapter) {
      throw new NotFoundError('Chapter not found.');
    }

    const config = CHAPTER_MEDIA_CONFIG[data.mediaType];

    const key =
      `publishers/${book.publisherId.toString()}` +
      `/books/${book._id.toString()}` +
      `/private/chapters/${chapterNumber}` +
      `/${data.mediaType}/${randomUUID()}.${config.extension}`;

    const uploadUrl = await this._storageService.generateUploadUrl(
      key,
      config.contentType,
      UPLOAD_URL_EXPIRES_IN,
    );

    return {
      uploadUrl,
      key,
      expiresIn: UPLOAD_URL_EXPIRES_IN,
    };
  }

  async completeChapterMediaUpload(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    data: ICompleteChapterMediaUploadDTO,
  ): Promise<BookChapterDocument> {
    const book = await this.getEditableBook(userId, bookId);

    const chapter =
      await this._bookChapterRepository.findByBookIdAndChapterNumber(
        book._id,
        chapterNumber,
      );

    if (!chapter) {
      throw new NotFoundError('Chapter not found.');
    }

    if (
      !Number.isInteger(data.durationSeconds) ||
      data.durationSeconds <= 0
    ) {
      throw new BadRequestError('Invalid media duration.');
    }

    const config = CHAPTER_MEDIA_CONFIG[data.mediaType];

    const expectedPrefix =
      `publishers/${book.publisherId.toString()}` +
      `/books/${book._id.toString()}` +
      `/private/chapters/${chapterNumber}/${data.mediaType}/`;

    if (!data.key.startsWith(expectedPrefix)) {
      throw new BadRequestError('Invalid media storage key.');
    }

    const fileName = data.key.slice(expectedPrefix.length);

    const uuid = fileName.slice(0, -(config.extension.length + 1));

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (
      !uuidPattern.test(uuid) ||
      fileName !== `${uuid}.${config.extension}`
    ) {
      throw new BadRequestError('Invalid media file name.');
    }

    const metadata = await this._storageService.getObjectMetadata(data.key);

    if (!metadata) {
      throw new BadRequestError('Uploaded media file was not found.');
    }

    if (metadata.contentType !== config.contentType) {
      throw new BadRequestError('Uploaded media has an invalid content type.');
    }

    if (
      metadata.contentLength === undefined ||
      !Number.isInteger(metadata.contentLength) ||
      metadata.contentLength <= 0
    ) {
      throw new BadRequestError('Invalid uploaded media file size.');
    }

    chapter.set(`media.${data.mediaType}`, {
      key: data.key,
      contentType: metadata.contentType,
      contentLength: metadata.contentLength,
      durationSeconds: data.durationSeconds,
    });

    await chapter.save();

    return chapter;
  }
}
