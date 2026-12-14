import api from './api/axios'
import type { ApiResponse } from '../types/publisherVerification'
import type { PublishedBookDetails, PublishedBooksResult } from '../types/publicBook'

export async function getPublishedBooks(
  params: { page?: number; limit?: number; categoryId?: string; search?: string } = {},
  signal?: AbortSignal,
): Promise<PublishedBooksResult> {
  const response = await api.get<ApiResponse<PublishedBooksResult>>('/books', {
    params,
    signal,
  })

  return response.data.data
}

export async function getPublishedBookDetails(
  slug: string,
  signal?: AbortSignal,
): Promise<PublishedBookDetails> {
  const response = await api.get<ApiResponse<PublishedBookDetails>>(
    `/books/${encodeURIComponent(slug)}`,
    { signal },
  )

  return response.data.data
}
