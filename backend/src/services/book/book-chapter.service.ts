import { BOOK_CHAPTER_MESSAGES, BOOK_MESSAGES, PUBLISHER_MESSAGES } from '../../constants/messages';
import mongoose, { Types } from 'mongoose';
import type { ClientSession } from 'mongoose';

import { randomUUID } from 'node:crypto';

import type { IBookAccessRepository } from '../../interfaces/repository/IBookAccessRepository';
import { IBookChapterRepository } from '../../interfaces/repository/IBookChapterRepository';
import { IBookRepository } from '../../interfaces/repository/IBookRepository';
import { IPublisherRepository } from '../../interfaces/repository/IPublisherRepository';

import type {
  IBookChapterService,
  IDeleteChapterResult,
} from '../../interfaces/service/book/IBookChapterService';
import type { IBookService } from '../../interfaces/service/book/IBookService';
import type { IPurchasedBookService } from '../../interfaces/service/book/IPurchasedBookService';

import type { BookChapterDocument } from '../../models/book/book-chapter.model';
import type { BookDocument } from '../../models/book/book.model';

import { BookStatus, ChatbotIndexingStatus } from '../../types/book.types';
import { PublisherVerificationStatus } from '../../types/publisher.types';

import { BadRequestError } from '../../errors/bad-request.error';
import { ForbiddenError } from '../../errors/forbidden.error';
import { NotFoundError } from '../../errors/not-found.error';

import type {
  IStorageCleanupTaskRepository,
  ICreateStorageCleanupTask,
} from '../../interfaces/repository/storage/IStorageCleanupTaskRepository';

import { StorageCleanupReason } from '../../types/storage.types';

import type { IStorageService } from '../../interfaces/service/storage/IStorageService';

import type {
  ChapterMediaType,
  IGenerateChapterMediaUploadUrlDTO,
  IGenerateChapterMediaUploadUrlResponseDTO,
  ICompleteChapterMediaUploadDTO,
  BookChapterOverviewDTO,
  ICreateBookChapterDTO,
  IUpdateBookChapterDTO,
  IBookChapterDetailsDTO
} from '../../dtos/book-chapter.dto';
import type { IPurchasedBookOverviewDTO } from '../../dtos/purchased-book.dto';

const UPLOAD_URL_EXPIRES_IN = 300;
const CHAPTER_MEDIA_DOWNLOAD_URL_EXPIRES_IN = 60 * 60;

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

export class BookChapterService
  implements IBookChapterService, IPurchasedBookService
{
  constructor(
    private readonly _bookChapterRepository: IBookChapterRepository,
    private readonly _bookRepository: IBookRepository,
    private readonly _publisherRepository: IPublisherRepository,
    private readonly _storageCleanupTaskRepository: IStorageCleanupTaskRepository,
    private readonly _storageService: IStorageService,
    private readonly _bookAccessRepository: Pick<
      IBookAccessRepository,
      'findOwnedBookIds'
    >,
    private readonly _bookService: Pick<
      IBookService,
      'getPublishedBookCardsByIds'
    >,
  ) {}

  // Checks whether the publisher owns the book
  // and whether the book is in an editable state.
  private async getEditableBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    session?: ClientSession,
  ): Promise<BookDocument> {
    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.PROFILE_NOT_FOUND);
    }

    if (
      publisher.verification.status !== PublisherVerificationStatus.APPROVED
    ) {
      throw new ForbiddenError(PUBLISHER_MESSAGES.CHAPTER_MANAGEMENT_APPROVAL_REQUIRED);
    }

    const book = await this._bookRepository.findByIdAndPublisherId(
      bookId,
      publisher._id,
      session,
    );

    if (!book) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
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

  // Retrieves a book only when it belongs to the requesting publisher.
  private async getPublisherOwnedBook(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<BookDocument> {
    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.PROFILE_NOT_FOUND);
    }

    const book = await this._bookRepository.findByIdAndPublisherId(
      bookId,
      publisher._id,
    );

    if (!book) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    return book;
  }

  async createChapter(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    data: ICreateBookChapterDTO,
  ): Promise<BookChapterDocument> {
    const session = await mongoose.startSession();
    try {
      return await session.withTransaction(async () => {
        const book = await this.getEditableBook(userId, bookId, session);
        const existingChapter =
          await this._bookChapterRepository.findByBookIdAndChapterNumber(
            book._id,
            data.chapterNumber,
            session,
          );
        if (existingChapter) {
          throw new BadRequestError(
            `Chapter ${data.chapterNumber} already exists.`,
          );
        }

        const chapter = await this._bookChapterRepository.create(
          {
            bookId: book._id,
            chapterNumber: data.chapterNumber,
            title: data.title,
            ...(data.summary !== undefined ? { summary: data.summary } : {}),
            readingContent: data.readingContent,
          },
          session,
        );
        // The parent document retains the session from getEditableBook.
        await this.updateBookContentMetadata(book, true);
        return chapter;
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
    } finally {
      await session.endSession();
    }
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
      throw new NotFoundError(BOOK_CHAPTER_MESSAGES.NOT_FOUND);
    }

    const updatedChapter = await this._bookChapterRepository.updateById(
      chapter._id,
      data,
    );

    if (!updatedChapter) {
      throw new NotFoundError(BOOK_CHAPTER_MESSAGES.NOT_FOUND);
    }

    // Increment the content version and mark indexing as pending.
    await this.updateBookContentMetadata(book);

    return updatedChapter;
  }

  async deleteChapter(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IDeleteChapterResult> {
    // 1. Verify publisher profile and approval.
    const publisher = await this._publisherRepository.findByUserId(userId);

    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.PROFILE_NOT_FOUND);
    }

    if (
      publisher.verification.status !==
      PublisherVerificationStatus.APPROVED
    ) {
      throw new ForbiddenError(PUBLISHER_MESSAGES.CHAPTER_MANAGEMENT_APPROVAL_REQUIRED);
    }

    const session = await mongoose.startSession();

    try {
      // 2. Execute all MongoDB operations in one transaction.
      const result = await session.withTransaction(
        async (): Promise<IDeleteChapterResult> => {
          // Find the publisher-owned book inside the transaction.
          const book = await this._bookRepository.findByIdAndPublisherId(
            bookId,
            publisher._id,
            session,
          );

          if (!book) {
            throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
          }

          // Only draft and rejected books can be modified.
          const editableStatuses: BookStatus[] = [
            BookStatus.DRAFT,
            BookStatus.REJECTED,
          ];

          if (!editableStatuses.includes(book.status)) {
            throw new ForbiddenError(
              'Chapters can only be deleted while the book is in draft or rejected status.',
            );
          }

          // Find the chapter inside the transaction.
          const chapter =
            await this._bookChapterRepository.findByBookIdAndChapterNumber(
              book._id,
              chapterNumber,
              session,
            );

          if (!chapter) {
            throw new NotFoundError(BOOK_CHAPTER_MESSAGES.NOT_FOUND);
          }

          // Collect audio and video S3 keys.
          const mediaKeys = [
            chapter.media?.audio?.key,
            chapter.media?.video?.key,
          ].filter(
            (key): key is string =>
              typeof key === 'string' && key.length > 0,
          );

          // Remove duplicate keys, if any.
          const uniqueMediaKeys = [...new Set(mediaKeys)];

          // Ensure the stored keys belong to this book and chapter.
          const expectedPrefix =
            `publishers/${publisher._id.toString()}` +
            `/books/${book._id.toString()}` +
            `/private/chapters/${chapterNumber}/`;

          if (
            uniqueMediaKeys.some(
              (key) => !key.startsWith(expectedPrefix),
            )
          ) {
            throw new BadRequestError(
              'Chapter contains an invalid media storage key.',
            );
          }

          // Create one cleanup task for each S3 object.
          const cleanupTasks: ICreateStorageCleanupTask[] =
            uniqueMediaKeys.map((key) => ({
              bookId: book._id,
              chapterNumber,
              key,
              reason: StorageCleanupReason.CHAPTER_DELETED,
            }));

          if (cleanupTasks.length > 0) {
            await this._storageCleanupTaskRepository.createMany(
              cleanupTasks,
              session,
            );
          }

          // Delete the chapter document.
          const deletedChapter =
            await this._bookChapterRepository.deleteByBookIdAndChapterNumber(
              book._id,
              chapterNumber,
              session,
            );

          if (!deletedChapter) {
            throw new NotFoundError(BOOK_CHAPTER_MESSAGES.NOT_FOUND);
          }

          // Update chapter count and chatbot metadata atomically.
          const updatedBook =
            await this._bookRepository.decrementChapterCountAndInvalidateChatbot(
              book._id,
              publisher._id,
              session,
            );

          if (!updatedBook) {
            throw new BadRequestError(
              'Unable to update the book chapter count. Please try again.',
            );
          }

          // Return the deletion result after successful transaction.
          return {
            bookId: updatedBook._id.toString(),
            chapterNumber: deletedChapter.chapterNumber,
            totalChapters: updatedBook.totalChapters,
            mediaCleanup:
              cleanupTasks.length > 0 ? 'scheduled' : 'not_required',
          };
        },
      );

      return result;
    } finally {
      await session.endSession();
    }
  }

  // Retrieves the chapter overview for a book.
  async getChaptersByBookId(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<BookChapterOverviewDTO[]> {
    const book = await this.getPublisherOwnedBook(userId, bookId);

    const chapters = await this._bookChapterRepository.findByBookId(
      book._id,
    );

    return chapters.map((chapter) => ({
      id: chapter._id.toString(),
      chapterNumber: chapter.chapterNumber,
      title: chapter.title,
      ...(chapter.summary !== undefined
        ? { summary: chapter.summary }
        : {}),
    }));
  }

  // Retrieves chapter content and temporary media URLs
  // after verifying that the publisher owns the book.
  async getChapterByNumber(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IBookChapterDetailsDTO> {
    const book = await this.getPublisherOwnedBook(userId, bookId);
    return this.loadChapterDetails(book._id, chapterNumber);
  }

  async getAdminChapterByNumber(
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IBookChapterDetailsDTO> {
    const book = await this._bookRepository.findById(bookId);
    if (!book || book.status === BookStatus.DRAFT) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    return this.loadChapterDetails(book._id, chapterNumber);
  }

  async getPurchasedBookOverview(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<IPurchasedBookOverviewDTO> {
    await this.requirePurchasedBookAccess(userId, bookId);

    const [book] = await this._bookService.getPublishedBookCardsByIds([bookId]);
    if (!book) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    const chapters =
      await this._bookChapterRepository.findOverviewByBookId(bookId);

    return {
      bookId: book.id,
      title: book.title,
      authorNames: book.authorNames,
      coverImageUrl: book.coverImageUrl,
      chapters: chapters.map(({ chapterNumber, title, summary, formats }) => ({
        chapterNumber,
        title,
        ...(summary !== undefined ? { summary } : {}),
        formats,
      })),
    };
  }

  async getPurchasedBookChapter(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IBookChapterDetailsDTO> {
    await this.requirePurchasedBookAccess(userId, bookId);

    const book = await this._bookRepository.findById(bookId);
    if (!book || book.status !== BookStatus.PUBLISHED) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    return this.loadChapterDetails(bookId, chapterNumber);
  }

  private async requirePurchasedBookAccess(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<void> {
    const ownedBookIds = await this._bookAccessRepository.findOwnedBookIds(
      userId,
      [bookId],
    );

    if (ownedBookIds.length === 0) {
      throw new ForbiddenError('You do not have access to this book.');
    }
  }

  private async loadChapterDetails(
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IBookChapterDetailsDTO> {
    const chapter =
      await this._bookChapterRepository.findByBookIdAndChapterNumber(
        bookId,
        chapterNumber,
      );

    if (!chapter) {
      throw new NotFoundError(BOOK_CHAPTER_MESSAGES.NOT_FOUND);
    }

    const audio = chapter.media?.audio;
    const video = chapter.media?.video;

    // Generate download URLs only for media that exists.
    const [audioUrl, videoUrl] = await Promise.all([
      audio
        ? this._storageService.generateDownloadUrl(
            audio.key,
            CHAPTER_MEDIA_DOWNLOAD_URL_EXPIRES_IN,
          )
        : Promise.resolve(null),

      video
        ? this._storageService.generateDownloadUrl(
            video.key,
            CHAPTER_MEDIA_DOWNLOAD_URL_EXPIRES_IN,
          )
        : Promise.resolve(null),
    ]);

    return {
      id: chapter._id.toString(),
      bookId: chapter.bookId.toString(),
      chapterNumber: chapter.chapterNumber,
      title: chapter.title,

      ...(chapter.summary !== undefined
        ? { summary: chapter.summary }
        : {}),

      readingContent: chapter.readingContent,

      media: {
        audio:
          audio && audioUrl
            ? {
                url: audioUrl,
                durationSeconds: audio.durationSeconds,
              }
            : null,

        video:
          video && videoUrl
            ? {
                url: videoUrl,
                durationSeconds: video.durationSeconds,
              }
            : null,
      },

      createdAt: chapter.createdAt,
      updatedAt: chapter.updatedAt,
    };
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
      throw new NotFoundError(BOOK_CHAPTER_MESSAGES.NOT_FOUND);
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
      throw new NotFoundError(BOOK_CHAPTER_MESSAGES.NOT_FOUND);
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
