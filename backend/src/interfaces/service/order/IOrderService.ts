import type { ICheckoutOrderDTO, IOrderSummaryDTO } from '../../../dtos/order.dto';

export interface IOrderService {
  createPendingOrderFromCart(userId: string): Promise<ICheckoutOrderDTO>;
  getOrder(userId: string, orderId: string): Promise<IOrderSummaryDTO>;
}
