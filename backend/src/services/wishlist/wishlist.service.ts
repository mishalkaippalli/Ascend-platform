import { Types } from 'mongoose';

import { BOOK_MESSAGES } from '../../constants/messages';
import type {
  IGetWishlistResultDTO,
  IWishlistStatusDTO,
} from '../../dtos/wishlist.dto';
import { NotFoundError } from '../../errors/not-found.error';
import type { IBookRepository } from '../../interfaces/repository/IBookRepository';
import type { IWishlistRepository } from '../../interfaces/repository/IWishlistRepository';
import type { IBookService } from '../../interfaces/service/book/IBookService';
import type { IWishlistService } from '../../interfaces/service/wishlist/IWishlistService';
import { BookStatus } from '../../types/book.types';

export class WishlistService implements IWishlistService {
  constructor(
    private readonly _wishlistRepository: IWishlistRepository,
    private readonly _bookRepository: Pick<IBookRepository, 'findById'>,
    private readonly _bookService: Pick<
      IBookService,
      'getPublishedBookCardsByIds'
    >,
  ) {}

  async getWishlist(
    userId: string,
    page: number,
    limit: number,
  ): Promise<IGetWishlistResultDTO> {
    const { items, total } = await this._wishlistRepository.findPageByUserId(
      new Types.ObjectId(userId),
      page,
      limit,
    );

    const cards = await this._bookService.getPublishedBookCardsByIds(
      items.map(({ bookId }) => bookId),
    );
    const cardsById = new Map(cards.map((card) => [card.id, card]));

    return {
      items: items.map(({ bookId, createdAt }) => {
        const id = bookId.toString();
        return {
          bookId: id,
          savedAt: createdAt.toISOString(),
          book: cardsById.get(id) ?? null,
        };
      }),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getWishlistStatus(
    userId: string,
    bookIds: readonly string[],
  ): Promise<IWishlistStatusDTO> {
    const savedBookIds = await this._wishlistRepository.findSavedBookIds(
      new Types.ObjectId(userId),
      bookIds.map((bookId) => new Types.ObjectId(bookId)),
    );

    return { savedBookIds: savedBookIds.map((bookId) => bookId.toString()) };
  }

  async saveBook(userId: string, bookId: string) {
    const book = await this._bookRepository.findById(
      new Types.ObjectId(bookId),
    );
    if (!book || book.status !== BookStatus.PUBLISHED) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    const created = await this._wishlistRepository.insertIfMissing(
      new Types.ObjectId(userId),
      book._id,
    );
    return {
      item: { bookId: book._id.toString(), saved: true as const },
      created,
    };
  }

  async removeBook(userId: string, bookId: string): Promise<void> {
    await this._wishlistRepository.removeByUserAndBook(
      new Types.ObjectId(userId),
      new Types.ObjectId(bookId),
    );
  }
}
