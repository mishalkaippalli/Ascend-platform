import api from '../api/axios'

import type {
  BookChapter,
  BookChapterApiResponse,
  BookChapterOverview,
  CreateBookChapterDTO,
  UpdateBookChapterDTO,
} from '../../types/bookChapter'

// Retrieve the chapter overview list for a book.
export async function getBookChapters(
  bookId: string,
): Promise<BookChapterOverview[]> {
  const response = await api.get<
    BookChapterApiResponse<BookChapterOverview[]>
  >(`/books/${bookId}/chapters`)

  return response.data.data
}

// Retrieve the complete content of an individual chapter.
export async function getBookChapterByNumber(
  bookId: string,
  chapterNumber: number,
): Promise<BookChapter> {
  const response = await api.get<BookChapterApiResponse<BookChapter>>(
    `/books/${bookId}/chapters/${chapterNumber}`,
  )

  return response.data.data
}

// Create a new chapter for a book.
export async function createBookChapter(
  bookId: string,
  data: CreateBookChapterDTO,
): Promise<BookChapter> {
  const response = await api.post<BookChapterApiResponse<BookChapter>>(
    `/books/${bookId}/chapters`,
    data,
  )

  return response.data.data
}

// Update the content of an existing chapter.
export async function updateBookChapter(
  bookId: string,
  chapterNumber: number,
  data: UpdateBookChapterDTO,
): Promise<BookChapter> {
  const response = await api.patch<BookChapterApiResponse<BookChapter>>(
    `/books/${bookId}/chapters/${chapterNumber}`,
    data,
  )

  return response.data.data
}