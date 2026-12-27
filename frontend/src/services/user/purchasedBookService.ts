import api from '../api/axios'
import type { ApiResponse } from '../../types/auth'
import type { BookChapterDetails } from '../../types/bookChapter'
import type { PurchasedBookOverview } from '../../types/purchasedBook'

export async function getPurchasedBookOverview(bookId: string, signal?: AbortSignal) {
  const { data } = await api.get<ApiResponse<PurchasedBookOverview>>(
    `/users/me/books/${encodeURIComponent(bookId)}`,
    { signal },
  )
  return data.data
}

export async function getPurchasedBookChapter(
  bookId: string,
  chapterNumber: number,
  signal?: AbortSignal,
) {
  const { data } = await api.get<ApiResponse<BookChapterDetails>>(
    `/users/me/books/${encodeURIComponent(bookId)}/chapters/${chapterNumber}`,
    { signal },
  )
  return data.data
}
