
export type PublisherBookStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'published'

// Represents one book displayed in the publisher's book listing.
export interface PublisherBookListItem {
  id: string
  title: string
  slug: string
  status: PublisherBookStatus

  coverImage?: {
    url: string
  } | null

  price: number
  salePrice: number | null

  totalChapters: number

  createdAt: string
  updatedAt: string
  submittedAt: string | null
}

// Pagination information returned by the backend.
export interface PublisherBooksPagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

// Complete API response structure.
export interface GetPublisherBooksResponse {
  success: boolean
  message: string
  data: {
    books: PublisherBookListItem[]
    pagination: PublisherBooksPagination
  }
}

// Query parameters accepted by the listing API.
export interface GetPublisherBooksParams {
  page?: number
  limit?: number
  status?: PublisherBookStatus
  search?: string
  sortBy?: 'createdAt' | 'updatedAt'
  sortOrder?: 'asc' | 'desc'
}

export interface PublisherBookDetails {
  id: string
  title: string
  slug: string
  description: string

  authorIds: string[]
  categoryIds: string[]

  coverImage?: {
    url: string
  } | null

  promotionalVideo?: {
    url: string
    durationSeconds: number
  } | null

  audioPreview?: {
    url: string
    durationSeconds: number
  } | null

  previewText: string

  price: number
  salePrice: number | null
  language: string

  status: PublisherBookStatus

  totalChapters: number
  submissionCount: number

  submittedAt: string | null
  reviewedAt?: string | null
  rejectionReason?: string | null
  publishedAt?: string | null

  createdAt: string
  updatedAt: string
}

export interface GetPublisherBookDetailsResponse {
  success: boolean
  message: string
  data: PublisherBookDetails
}
