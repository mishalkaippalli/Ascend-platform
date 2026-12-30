import type { Types } from 'mongoose';

import { BOOK_CHAPTER_MESSAGES, BOOK_MESSAGES } from '../../constants/messages';
import type { IChapterTextPositionDTO } from '../../dtos/chapter-reading-position.dto';
import { BadRequestError } from '../../errors/bad-request.error';
import { ForbiddenError } from '../../errors/forbidden.error';
import { NotFoundError } from '../../errors/not-found.error';
import type { IBookAccessRepository } from '../../interfaces/repository/IBookAccessRepository';
import type { IBookChapterRepository } from '../../interfaces/repository/IBookChapterRepository';
import type { IBookRepository } from '../../interfaces/repository/IBookRepository';
import type { IChapterReadingPositionRepository } from '../../interfaces/repository/IChapterReadingPositionRepository';
import type { IChapterReadingPositionService } from '../../interfaces/service/book/IChapterReadingPositionService';
import { BookStatus } from '../../types/book.types';

function countParagraphs(readingContent: string): number {
  return readingContent.split(/\r?\n[\t ]*\r?\n/).filter((part) => part.trim())
    .length;
}

export class ChapterReadingPositionService implements IChapterReadingPositionService {
  constructor(
    private readonly _positionRepository: IChapterReadingPositionRepository,
    private readonly _bookAccessRepository: Pick<
      IBookAccessRepository,
      'findOwnedBookIds'
    >,
    private readonly _bookRepository: Pick<IBookRepository, 'findById'>,
    private readonly _chapterRepository: Pick<
      IBookChapterRepository,
      'findByBookIdAndChapterNumber'
    >,
  ) {}

  async getTextPosition(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ): Promise<IChapterTextPositionDTO> {
    const chapter = await this.requireAccessibleChapter(
      userId,
      bookId,
      chapterNumber,
    );
    const paragraphIndex =
      await this._positionRepository.findTextParagraphIndex(
        userId,
        bookId,
        chapter._id,
      );

    return {
      paragraphIndex:
        paragraphIndex !== null &&
        paragraphIndex < countParagraphs(chapter.readingContent)
          ? paragraphIndex
          : null,
    };
  }

  async saveTextPosition(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    paragraphIndex: number,
  ): Promise<void> {
    const chapter = await this.requireAccessibleChapter(
      userId,
      bookId,
      chapterNumber,
    );
    if (
      !Number.isSafeInteger(paragraphIndex) ||
      paragraphIndex < 0 ||
      paragraphIndex >= countParagraphs(chapter.readingContent)
    ) {
      throw new BadRequestError('Paragraph index is outside this chapter.');
    }

    await this._positionRepository.saveTextParagraphIndex(
      userId,
      bookId,
      chapter._id,
      paragraphIndex,
    );
  }

  private async requireAccessibleChapter(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
  ) {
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

    const chapter = await this._chapterRepository.findByBookIdAndChapterNumber(
      bookId,
      chapterNumber,
    );
    if (!chapter) {
      throw new NotFoundError(BOOK_CHAPTER_MESSAGES.NOT_FOUND);
    }
    return chapter;
  }
}
