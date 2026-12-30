import api from '../api/axios'
import type { ApiResponse } from '../../types/auth'
import type { ReadingProgress } from '../../types/readingProgress'

export async function getReadingProgress(bookId: string, signal?: AbortSignal) {
  const { data } = await api.get<ApiResponse<ReadingProgress>>(
    `/users/me/books/${encodeURIComponent(bookId)}/progress`,
    { signal },
  )
  return data.data
}

export async function saveLastOpenedChapter(
  bookId: string,
  chapterNumber: number,
  signal?: AbortSignal,
): Promise<void> {
  await api.put(
    `/users/me/books/${encodeURIComponent(bookId)}/chapters/${chapterNumber}/position`,
    undefined,
    { signal },
  )
}

export async function markChapterComplete(
  bookId: string,
  chapterNumber: number,
  signal?: AbortSignal,
) {
  const { data } = await api.put<ApiResponse<ReadingProgress>>(
    `/users/me/books/${encodeURIComponent(bookId)}/chapters/${chapterNumber}/completion`,
    undefined,
    { signal },
  )
  return data.data
}

export async function unmarkChapterComplete(
  bookId: string,
  chapterNumber: number,
  signal?: AbortSignal,
) {
  const { data } = await api.delete<ApiResponse<ReadingProgress>>(
    `/users/me/books/${encodeURIComponent(bookId)}/chapters/${chapterNumber}/completion`,
    { signal },
  )
  return data.data
}
