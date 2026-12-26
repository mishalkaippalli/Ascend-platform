import api from '../api/axios'
import type { ApiResponse } from '../../types/auth'
import type { MyBooksResult } from '../../types/myBooks'

export async function getMyBooks(
  params: { page?: number; limit?: number } = {},
  signal?: AbortSignal,
): Promise<MyBooksResult> {
  const response = await api.get<ApiResponse<MyBooksResult>>('/users/me/books', {
    params,
    signal,
  })

  return response.data.data
}
