import { Types } from 'mongoose';

import type { IGetMyBooksResultDTO } from '../../dtos/my-books.dto';
import type { IBookAccessRepository } from '../../interfaces/repository/IBookAccessRepository';
import type { IBookService } from '../../interfaces/service/book/IBookService';
import type { IMyBooksService } from '../../interfaces/service/book/IMyBooksService';

export class MyBooksService implements IMyBooksService {
  constructor(
    private readonly _bookAccessRepository: Pick<
      IBookAccessRepository,
      'findPageByUserId'
    >,
    private readonly _bookService: Pick<
      IBookService,
      'getPublishedBookCardsByIds'
    >,
  ) {}

  async getMyBooks(
    userId: string,
    page: number,
    limit: number,
  ): Promise<IGetMyBooksResultDTO> {
    const { entries, total } =
      await this._bookAccessRepository.findPageByUserId(
        new Types.ObjectId(userId),
        page,
        limit,
      );

    const bookIds = entries.map(({ bookId }) => bookId);
    const cards = await this._bookService.getPublishedBookCardsByIds(bookIds);
    const cardsById = new Map(cards.map((card) => [card.id, card]));

    return {
      items: entries.map(({ bookId, createdAt }) => {
        const id = bookId.toString();
        const card = cardsById.get(id);

        return {
          bookId: id,
          accessGrantedAt: createdAt.toISOString(),
          book: card
            ? {
                title: card.title,
                authorNames: card.authorNames,
                coverImageUrl: card.coverImageUrl,
                ratingSummary: card.ratingSummary,
              }
            : null,
        };
      }),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}
