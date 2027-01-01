import api from './api/axios'
import type { ApiResponse } from '../types/auth'
import type { BookReviewsQuery, BookReviewsResult } from '../types/bookRatingReview'

export async function getBookReviews(
  bookId: string,
  params: BookReviewsQuery,
  signal?: AbortSignal,
): Promise<BookReviewsResult> {
  const { data } = await api.get<ApiResponse<BookReviewsResult>>(
    `/books/${encodeURIComponent(bookId)}/reviews`,
    { params, signal },
  )
  return data.data
}
