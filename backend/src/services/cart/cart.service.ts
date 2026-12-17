import { Types } from 'mongoose';

import { BOOK_MESSAGES } from '../../constants/messages';
import type { IAddedCartItemDTO, IGetCartResultDTO } from '../../dtos/cart.dto';
import { NotFoundError } from '../../errors/not-found.error';
import type { IBookRepository } from '../../interfaces/repository/IBookRepository';
import type { ICartRepository } from '../../interfaces/repository/ICartRepository';
import type { IBookService } from '../../interfaces/service/book/IBookService';
import type { ICartService } from '../../interfaces/service/cart/ICartService';
import { BookStatus } from '../../types/book.types';

export class CartService implements ICartService {
  constructor(
    private readonly _cartRepository: ICartRepository,
    private readonly _bookRepository: Pick<IBookRepository, 'findById'>,
    private readonly _bookService: Pick<
      IBookService,
      'getPublishedBookCardsWithPricesByIds'
    >,
  ) {}

  async getCart(userId: string): Promise<IGetCartResultDTO> {
    const entries = await this._cartRepository.findByUserId(
      new Types.ObjectId(userId),
    );
    const cards = await this._bookService.getPublishedBookCardsWithPricesByIds(
      entries.map(({ bookId }) => bookId),
    );
    const cardsById = new Map(cards.map((card) => [card.book.id, card]));

    const items = entries.map(({ bookId, createdAt }) => {
      const id = bookId.toString();
      const card = cardsById.get(id);

      return {
        bookId: id,
        addedAt: createdAt.toISOString(),
        book: card?.book ?? null,
        unitPriceInPaise: card?.unitPriceInPaise ?? null,
      };
    });

    return {
      items,
      subtotalInPaise: items.reduce(
        (total, item) => total + (item.unitPriceInPaise ?? 0),
        0,
      ),
    };
  }

  async addBook(
    userId: string,
    bookId: string,
  ): Promise<{ item: IAddedCartItemDTO; created: boolean }> {
    const book = await this._bookRepository.findById(
      new Types.ObjectId(bookId),
    );
    if (!book || book.status !== BookStatus.PUBLISHED) {
      throw new NotFoundError(BOOK_MESSAGES.NOT_FOUND);
    }

    const created = await this._cartRepository.insertIfMissing(
      new Types.ObjectId(userId),
      book._id,
    );

    return { item: { bookId: book._id.toString(), inCart: true }, created };
  }

  async removeBook(userId: string, bookId: string): Promise<void> {
    await this._cartRepository.removeByUserAndBook(
      new Types.ObjectId(userId),
      new Types.ObjectId(bookId),
    );
  }
}
