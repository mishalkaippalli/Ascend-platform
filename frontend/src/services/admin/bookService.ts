import api from '../api/axios'
import type {
  AdminBookDetails,
  AdminBooksResult,
  AdminBookStatus,
} from '../../types/adminBook'
import type { BookChapterDetails } from '../../types/bookChapter'
import type { ApiResponse } from '../../types/publisherVerification'

export interface AdminBooksFilters {
  page?: number
  limit?: number
  status?: AdminBookStatus
  search?: string
}

export type BookReviewRequest = { submissionCount: number } & (
  | { action: 'verify' }
  | { action: 'reject'; reason: string }
  | { action: 'publish' }
)

const booksPath = '/admin/books'

function bookPath(bookId: string): string {
  return `${booksPath}/${encodeURIComponent(bookId)}`
}

export async function getAdminBooks(
  params: AdminBooksFilters,
  signal?: AbortSignal,
): Promise<AdminBooksResult> {
  const response = await api.get<ApiResponse<AdminBooksResult>>(
    booksPath,
    { params, signal },
  )
  return response.data.data
}

export async function getAdminBookDetails(
  bookId: string,
  signal?: AbortSignal,
): Promise<AdminBookDetails> {
  const response = await api.get<ApiResponse<AdminBookDetails>>(
    bookPath(bookId),
    { signal },
  )
  return response.data.data
}

export async function getAdminBookChapter(
  bookId: string,
  chapterNumber: number,
  signal?: AbortSignal,
): Promise<BookChapterDetails> {
  const response = await api.get<ApiResponse<BookChapterDetails>>(
    `${bookPath(bookId)}/chapters/${chapterNumber}`,
    { signal },
  )
  return response.data.data
}

export async function reviewAdminBook(
  bookId: string,
  decision: BookReviewRequest,
): Promise<void> {
  await api.patch(`${bookPath(bookId)}/review`, decision)
}
