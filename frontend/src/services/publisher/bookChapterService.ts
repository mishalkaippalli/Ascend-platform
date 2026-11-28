import api from '../api/axios'

import type {
  BookChapterDetails,
  BookChapterMutationResult,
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
): Promise<BookChapterDetails> {
  const response = await api.get<
    BookChapterApiResponse<BookChapterDetails>
  >(`/books/${bookId}/chapters/${chapterNumber}`)

  return response.data.data
}

// Create a new chapter for a book.
export async function createBookChapter(
  bookId: string,
  data: CreateBookChapterDTO,
): Promise<BookChapterMutationResult> {
  const response = await api.post<
    BookChapterApiResponse<BookChapterMutationResult>
  >(`/books/${bookId}/chapters`, data)

  return response.data.data
}

// Update the content of an existing chapter.
export async function updateBookChapter(
  bookId: string,
  chapterNumber: number,
  data: UpdateBookChapterDTO,
): Promise<BookChapterMutationResult> {
  const response = await api.patch<
    BookChapterApiResponse<BookChapterMutationResult>
  >(`/books/${bookId}/chapters/${chapterNumber}`, data)

  return response.data.data
}

// Delete an existing chapter and its associated media through the backend.
export async function deleteBookChapter(
  bookId: string,
  chapterNumber: number,
): Promise<void> {
  await api.delete(`/books/${bookId}/chapters/${chapterNumber}`)
}
