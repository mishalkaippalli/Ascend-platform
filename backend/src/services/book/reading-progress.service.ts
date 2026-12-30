import type { Types } from 'mongoose';

import { BOOK_CHAPTER_MESSAGES, BOOK_MESSAGES } from '../../constants/messages';
import type { IReadingProgressDTO } from '../../dtos/reading-progress.dto';
import { ForbiddenError } from '../../errors/forbidden.error';
import { NotFoundError } from '../../errors/not-found.error';
import type { IBookAccessRepository } from '../../interfaces/repository/IBookAccessRepository';
import type { IBookChapterRepository } from '../../interfaces/repository/IBookChapterRepository';
import type { IBookRepository } from '../../interfaces/repository/IBookRepository';
import type { IReadingProgressRepository } from '../../interfaces/repository/IReadingProgressRepository';
import type { IReadingProgressService } from '../../interfaces/service/book/IReadingProgressService';
import { BookStatus } from '../../types/book.types';

export class ReadingProgressService implements IReadingProgressService {
  constructor(
    private readonly _readingProgressRepository: IReadingProgressRepository,
    private readonly _bookAccessRepository: Pick<
      IBookAccessRepository,
      'findOwnedBookIds'
    >,
    private readonly _bookRepository: Pick<IBookRepository, 'findById'>,
    private readonly _bookChapterRepository: Pick<
      IBookChapterRepository,
      'findIdsAndNumbersByBookId'
    >,
  ) {}

  async getProgress(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
  ): Promise<IReadingProgressDTO> {
    await this.requireAccessibleBook(userId, bookId);

    const [chapters, completedChapterIds, lastOpenedChapterId] =
      await Promise.all([
        this._bookChapterRepository.findIdsAndNumbersByBookId(bookId),
        this._readingProgressRepository.findCompletedChapterIds(userId, bookId),
        this._readingProgressRepository.findLastOpenedChapterId(userId, bookId),
      ]);

    return this.toProgressDTO(
      chapters,
      completedChapterIds,
      lastOpenedChapterId,
    );
  }

  markChapterComplete(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IReadingProgressDTO> {
    return this.updateChapterCompletion(userId, bookId, chapterNumber, true);
  }

  unmarkChapterComplete(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IReadingProgressDTO> {
    return this.updateChapterCompletion(userId, bookId, chapterNumber, false);
  }

  private async updateChapterCompletion(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    completed: boolean,
  ): Promise<IReadingProgressDTO> {
    await this.requireAccessibleBook(userId, bookId);

    const chapters =
      await this._bookChapterRepository.findIdsAndNumbersByBookId(bookId);
    const chapter = chapters.find(
      (item) => item.chapterNumber === chapterNumber,
    );
    if (!chapter) {
      throw new NotFoundError(BOOK_CHAPTER_MESSAGES.NOT_FOUND);
    }

    const completedChapterIds = completed
      ? await this._readingProgressRepository.markChapterComplete(
          userId,
          bookId,
          chapter._id,
        )
      : await this._readingProgressRepository.unmarkChapterComplete(
          userId,
          bookId,
          chapter._id,
        );

    const lastOpenedChapterId =
      await this._readingProgressRepository.findLastOpenedChapterId(
        userId,
        bookId,
      );

    return this.toProgressDTO(
      chapters,
      completedChapterIds,
      lastOpenedChapterId,
    );
  }

  async saveLastOpenedChapter(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<void> {
    await this.requireAccessibleBook(userId, bookId);

    const chapters =
      await this._bookChapterRepository.findIdsAndNumbersByBookId(bookId);
    const chapter = chapters.find(
      (item) => item.chapterNumber === chapterNumber,
    );
    if (!chapter) {
      throw new NotFoundError(BOOK_CHAPTER_MESSAGES.NOT_FOUND);
    }

    await this._readingProgressRepository.saveLastOpenedChapterId(
      userId,
      bookId,
      chapter._id,
    );
  }

  private async requireAccessibleBook(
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

    const book = await this._bookRepository.findById(bookId);
    if (!book || book.status !== BookStatus.PUBLISHED) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }
  }

  private toProgressDTO(
    chapters: { _id: Types.ObjectId; chapterNumber: number }[],
    completedChapterIds: Types.ObjectId[],
    lastOpenedChapterId: Types.ObjectId | null,
  ): IReadingProgressDTO {
    const completedIds = new Set(
      completedChapterIds.map((id) => id.toString()),
    );
    const completedChapterNumbers = chapters
      .filter(({ _id }) => completedIds.has(_id.toString()))
      .map(({ chapterNumber }) => chapterNumber);
    const totalChapters = chapters.length;

    return {
      completedChapterNumbers,
      totalChapters,
      lastOpenedChapterNumber:
        chapters.find(({ _id }) => _id.equals(lastOpenedChapterId))
          ?.chapterNumber ?? null,
      completionPercentage:
        totalChapters === 0
          ? 0
          : Math.floor((completedChapterNumbers.length / totalChapters) * 100),
    };
  }
}
