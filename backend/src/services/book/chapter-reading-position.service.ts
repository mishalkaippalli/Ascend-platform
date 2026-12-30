import type { Types } from 'mongoose';

import { BOOK_CHAPTER_MESSAGES, BOOK_MESSAGES } from '../../constants/messages';
import type { ChapterMediaType } from '../../dtos/book-chapter.dto';
import type {
  IChapterMediaPositionDTO,
  IChapterTextPositionDTO,
} from '../../dtos/chapter-reading-position.dto';
import { BadRequestError } from '../../errors/bad-request.error';
import { ForbiddenError } from '../../errors/forbidden.error';
import { NotFoundError } from '../../errors/not-found.error';
import type { IBookAccessRepository } from '../../interfaces/repository/IBookAccessRepository';
import type { IBookChapterRepository } from '../../interfaces/repository/IBookChapterRepository';
import type { IBookRepository } from '../../interfaces/repository/IBookRepository';
import type { IChapterReadingPositionRepository } from '../../interfaces/repository/IChapterReadingPositionRepository';
import type { IChapterReadingPositionService } from '../../interfaces/service/book/IChapterReadingPositionService';
import { BookStatus } from '../../types/book.types';

function splitParagraphs(readingContent: string): string[] {
  return readingContent.split(/\r?\n[\t ]*\r?\n/).filter((part) => part.trim());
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

  async getMediaPosition(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    mediaType: ChapterMediaType,
  ): Promise<IChapterMediaPositionDTO> {
    const chapter = await this.requireAccessibleChapter(
      userId,
      bookId,
      chapterNumber,
    );
    const media = chapter.media?.[mediaType];
    if (!media) {
      throw new NotFoundError('This chapter format is unavailable.');
    }

    const seconds = await this._positionRepository.findMediaSeconds(
      userId,
      bookId,
      chapter._id,
      mediaType,
    );

    return {
      seconds:
        seconds !== null &&
        Number.isFinite(seconds) &&
        seconds >= 0 &&
        seconds < media.durationSeconds
          ? seconds
          : null,
    };
  }

  async saveMediaPosition(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    mediaType: ChapterMediaType,
    seconds: number,
  ): Promise<void> {
    const chapter = await this.requireAccessibleChapter(
      userId,
      bookId,
      chapterNumber,
    );
    const media = chapter.media?.[mediaType];
    if (!media) {
      throw new NotFoundError('This chapter format is unavailable.');
    }
    if (
      !Number.isFinite(seconds) ||
      seconds < 0 ||
      seconds > media.durationSeconds
    ) {
      throw new BadRequestError(
        'Playback position is outside this chapter media.',
      );
    }

    await this._positionRepository.saveMediaSeconds(
      userId,
      bookId,
      chapter._id,
      mediaType,
      seconds,
    );
  }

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
    const position = await this._positionRepository.findTextParagraphIndex(
      userId,
      bookId,
      chapter._id,
    );

    const paragraphs = splitParagraphs(chapter.readingContent);
    const paragraph = position
      ? paragraphs[position.paragraphIndex]
      : undefined;
    if (!position || paragraph === undefined)
      return { paragraphIndex: null, characterOffset: 0 };
    return {
      paragraphIndex: position.paragraphIndex,
      characterOffset:
        position.characterOffset < paragraph.length
          ? position.characterOffset
          : 0,
    };
  }

  async saveTextPosition(
    userId: Types.ObjectId,
    bookId: Types.ObjectId,
    chapterNumber: number,
    paragraphIndex: number,
    characterOffset = 0,
  ): Promise<void> {
    const chapter = await this.requireAccessibleChapter(
      userId,
      bookId,
      chapterNumber,
    );
    if (
      !Number.isSafeInteger(paragraphIndex) ||
      paragraphIndex < 0 ||
      paragraphIndex >= splitParagraphs(chapter.readingContent).length ||
      !Number.isSafeInteger(characterOffset) ||
      characterOffset < 0 ||
      characterOffset >=
        (splitParagraphs(chapter.readingContent)[paragraphIndex]?.length ?? 0)
    ) {
      throw new BadRequestError('Paragraph index is outside this chapter.');
    }

    await this._positionRepository.saveTextParagraphIndex(
      userId,
      bookId,
      chapter._id,
      paragraphIndex,
      characterOffset,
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
