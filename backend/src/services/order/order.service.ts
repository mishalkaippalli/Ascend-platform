import { Types, type HydratedDocument } from 'mongoose';

import type { ICheckoutOrderDTO, IOrderSummaryDTO } from '../../dtos/order.dto';
import { BadRequestError } from '../../errors/bad-request.error';
import { NotFoundError } from '../../errors/not-found.error';
import type { IBookAccessRepository } from '../../interfaces/repository/IBookAccessRepository';
import type { IBookRepository } from '../../interfaces/repository/IBookRepository';
import type { ICartRepository } from '../../interfaces/repository/ICartRepository';
import type {
  CreateOrderData,
  IOrderRepository,
} from '../../interfaces/repository/IOrderRepository';
import type { IOrderService } from '../../interfaces/service/order/IOrderService';
import type { IOrder } from '../../models/order/order.model';
import { OrderStatus } from '../../types/order.types';

export class OrderService implements IOrderService {
  constructor(
    private readonly _cartRepository: Pick<ICartRepository, 'findByUserId'>,
    private readonly _bookRepository: Pick<IBookRepository, 'findPublishedBooks'>,
    private readonly _bookAccessRepository: IBookAccessRepository,
    private readonly _orderRepository: IOrderRepository,
  ) {}

  async createPendingOrderFromCart(userId: string): Promise<ICheckoutOrderDTO> {
    const buyerId = new Types.ObjectId(userId);
    const entries = await this._cartRepository.findByUserId(buyerId);
    const bookIds = entries.map((entry) => entry.bookId);

    if (bookIds.length === 0) {
      throw new BadRequestError('Your cart is empty.');
    }

    const [ownedBookIds, published] = await Promise.all([
      this._bookAccessRepository.findOwnedBookIds(buyerId, bookIds),
      this._bookRepository.findPublishedBooks({
        bookIds,
        page: 1,
        limit: bookIds.length,
      }),
    ]);
    const ownedIds = new Set(ownedBookIds.map((id) => id.toString()));
    const publishedById = new Map(published.books.map((book) => [book.id, book]));
    const items: CreateOrderData['items'] = [];
    const excludedItems: ICheckoutOrderDTO['excludedItems'] = [];

    for (const { bookId } of entries) {
      const id = bookId.toString();
      if (ownedIds.has(id)) {
        excludedItems.push({ bookId: id, reason: 'already_owned' });
        continue;
      }

      const book = publishedById.get(id);
      if (!book) {
        excludedItems.push({ bookId: id, reason: 'unavailable' });
        continue;
      }

      items.push({
        bookId,
        publisherId: new Types.ObjectId(book.publisherId),
        title: book.title,
        unitPriceInPaise: book.salePriceInPaise ?? book.priceInPaise,
      });
    }

    if (items.length === 0) {
      if (excludedItems.every(({ reason }) => reason === 'already_owned')) {
        throw new BadRequestError(
          excludedItems.length === 1
            ? 'You already have access to this book.'
            : 'You already have access to all the books in your cart.',
        );
      }

      throw new BadRequestError('None of the books in your cart are available to buy.');
    }

    const totalInPaise = items.reduce((total, item) => total + item.unitPriceInPaise, 0);
    const order = await this._orderRepository.create({ userId: buyerId, items, totalInPaise });

    return {
      ...this.toOrderSummary(order),
      status: OrderStatus.PENDING,
      excludedItems,
    };
  }

  async getOrder(userId: string, orderId: string): Promise<IOrderSummaryDTO> {
    const order = await this._orderRepository.findByIdAndUserId(
      new Types.ObjectId(orderId),
      new Types.ObjectId(userId),
    );

    if (!order) {
      throw new NotFoundError('Order not found.');
    }

    return this.toOrderSummary(order);
  }

  private toOrderSummary(order: HydratedDocument<IOrder>): IOrderSummaryDTO {
    return {
      orderId: order._id.toString(),
      status: order.status,
      currency: order.currency,
      items: order.items.map(({ bookId, title, unitPriceInPaise }) => ({
        bookId: bookId.toString(),
        title,
        unitPriceInPaise,
      })),
      totalInPaise: order.totalInPaise,
    };
  }
}
