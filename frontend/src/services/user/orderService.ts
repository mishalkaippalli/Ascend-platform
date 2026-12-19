import api from '../api/axios'
import type { ApiResponse } from '../../types/auth'
import type { CheckoutOrder, OrderSummary } from '../../types/order'

export async function createPendingOrder(): Promise<CheckoutOrder> {
  const response = await api.post<ApiResponse<CheckoutOrder>>('/orders')
  return response.data.data
}

export async function getOrder(
  orderId: string,
  signal?: AbortSignal,
): Promise<OrderSummary> {
  const response = await api.get<ApiResponse<OrderSummary>>(
    `/orders/${encodeURIComponent(orderId)}`,
    { signal },
  )
  return response.data.data
}
