import api from '../api/axios'
import type { ApiResponse } from '../../types/auth'
import type {
  SavedWishlistItem,
  WishlistResult,
  WishlistStatusResult,
} from '../../types/wishlist'

export async function getWishlist(
  params: { page?: number; limit?: number } = {},
  signal?: AbortSignal,
): Promise<WishlistResult> {
  const response = await api.get<ApiResponse<WishlistResult>>('/wishlist', {
    params,
    signal,
  })
  return response.data.data
}

export async function getWishlistStatus(
  bookIds: readonly string[],
  signal?: AbortSignal,
): Promise<WishlistStatusResult> {
  if (bookIds.length === 0) {
    return { savedBookIds: [] }
  }

  const response = await api.get<ApiResponse<WishlistStatusResult>>(
    '/wishlist/status',
    { params: { bookIds: bookIds.join(',') }, signal },
  )
  return response.data.data
}

export async function saveWishlistBook(
  bookId: string,
): Promise<SavedWishlistItem> {
  const response = await api.put<ApiResponse<SavedWishlistItem>>(
    `/wishlist/${encodeURIComponent(bookId)}`,
  )
  return response.data.data
}

export async function removeWishlistBook(bookId: string): Promise<void> {
  await api.delete(`/wishlist/${encodeURIComponent(bookId)}`)
}
