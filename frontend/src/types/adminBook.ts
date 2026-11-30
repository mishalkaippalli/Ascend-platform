import type { BookChapterOverview } from './bookChapter'
import type { PublisherBookDetails, PublisherBooksPagination } from './publisherBook'

export type AdminBookStatus =
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'published'

export interface AdminBookPublisher {
  id: string
  name: string | null
}

export interface AdminBookListItem {
  id: string
  title: string
  status: AdminBookStatus
  submittedAt: string | null
  publisher: AdminBookPublisher
}

export interface AdminBooksResult {
  books: AdminBookListItem[]
  pagination: PublisherBooksPagination
}

export interface AdminBookDetails extends Omit<PublisherBookDetails, 'status'> {
  status: AdminBookStatus
  publisher: AdminBookPublisher
  authors: { id: string; name: string }[]
  categories: { id: string; name: string }[]
  chapters: BookChapterOverview[]
  reviewedBy: string | null
  reviewerName: string | null
}
