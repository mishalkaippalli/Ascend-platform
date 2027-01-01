import api from '../api/axios'
import type { ApiResponse } from '../../types/auth'
import type {
  BookRatingReview,
  SaveBookRatingReview,
} from '../../types/bookRatingReview'

function reviewPath(bookId: string): string {
  return `/users/me/books/${encodeURIComponent(bookId)}/review`
}

export async function getMyBookReview(
  bookId: string,
  signal?: AbortSignal,
): Promise<BookRatingReview | null> {
  const { data } = await api.get<ApiResponse<BookRatingReview | null>>(
    reviewPath(bookId),
    { signal },
  )
  return data.data
}

export async function saveMyBookReview(
  bookId: string,
  review: SaveBookRatingReview,
): Promise<BookRatingReview> {
  const { data } = await api.put<ApiResponse<BookRatingReview>>(
    reviewPath(bookId),
    review,
  )
  return data.data
}

export async function deleteMyBookReview(bookId: string): Promise<void> {
  await api.delete(reviewPath(bookId))
}
