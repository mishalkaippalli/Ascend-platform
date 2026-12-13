import api from './api/axios'
import type { ApiResponse } from '../types/publisherVerification'
import type { PublishedBooksResult } from '../types/publicBook'

export async function getPublishedBooks(
  params: { page?: number; limit?: number } = {},
  signal?: AbortSignal,
): Promise<PublishedBooksResult> {
  const response = await api.get<ApiResponse<PublishedBooksResult>>('/books', {
    params,
    signal,
  })

  return response.data.data
}
