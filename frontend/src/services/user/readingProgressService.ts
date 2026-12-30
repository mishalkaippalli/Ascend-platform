import api from '../api/axios'
import type { ApiResponse } from '../../types/auth'
import type { ChapterMediaType } from '../../types/chapterAsset'
import type { ChapterMediaPosition, ChapterTextPosition, ReadingProgress } from '../../types/readingProgress'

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

function chapterTextPositionPath(bookId: string, chapterNumber: number): string {
  return `/users/me/books/${encodeURIComponent(bookId)}/chapters/${chapterNumber}/position/text`
}

export async function getChapterTextPosition(
  bookId: string,
  chapterNumber: number,
  signal?: AbortSignal,
): Promise<ChapterTextPosition> {
  const { data } = await api.get<ApiResponse<ChapterTextPosition>>(
    chapterTextPositionPath(bookId, chapterNumber),
    { signal },
  )
  return data.data
}

export async function saveChapterTextPosition(
  bookId: string,
  chapterNumber: number,
  paragraphIndex: number,
  signal?: AbortSignal,
  characterOffset = 0,
): Promise<void> {
  await api.put(chapterTextPositionPath(bookId, chapterNumber), { paragraphIndex, characterOffset }, { signal })
}

function chapterMediaPositionPath(
  bookId: string,
  chapterNumber: number,
  mediaType: ChapterMediaType,
): string {
  return `/users/me/books/${encodeURIComponent(bookId)}/chapters/${chapterNumber}/position/${mediaType}`
}

export async function getChapterMediaPosition(
  bookId: string,
  chapterNumber: number,
  mediaType: ChapterMediaType,
  signal?: AbortSignal,
): Promise<ChapterMediaPosition> {
  const { data } = await api.get<ApiResponse<ChapterMediaPosition>>(
    chapterMediaPositionPath(bookId, chapterNumber, mediaType),
    { signal },
  )
  return data.data
}

export async function saveChapterMediaPosition(
  bookId: string,
  chapterNumber: number,
  mediaType: ChapterMediaType,
  seconds: number,
  signal?: AbortSignal,
): Promise<void> {
  await api.put(
    chapterMediaPositionPath(bookId, chapterNumber, mediaType),
    { seconds },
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
