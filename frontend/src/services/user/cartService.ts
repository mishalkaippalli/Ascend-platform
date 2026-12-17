import api from '../api/axios'
import type { ApiResponse } from '../../types/auth'
import type { AddedCartItem, CartResult } from '../../types/cart'

export async function getCart(signal?: AbortSignal): Promise<CartResult> {
  const response = await api.get<ApiResponse<CartResult>>('/cart', { signal })
  return response.data.data
}

export async function addCartBook(bookId: string): Promise<AddedCartItem> {
  const response = await api.put<ApiResponse<AddedCartItem>>(
    `/cart/${encodeURIComponent(bookId)}`,
  )
  return response.data.data
}

export async function removeCartBook(bookId: string): Promise<void> {
  await api.delete(`/cart/${encodeURIComponent(bookId)}`)
}
