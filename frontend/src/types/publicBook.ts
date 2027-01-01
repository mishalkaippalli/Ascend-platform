import type { BookRatingSummary } from './bookRatingReview'

export interface PublishedBook {
  id: string
  slug: string
  title: string
  authorNames: string[]
  categories: { id: string; name: string }[]
  language: string | null
  coverImageUrl: string | null
  price: number
  salePrice: number | null
  ratingSummary: BookRatingSummary
}

export interface PublishedBooksResult {
  books: PublishedBook[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface PublishedBookDetails {
  id: string
  slug: string
  title: string
  description: string
  publisherName: string | null
  authorNames: string[]
  categories: { id: string; name: string }[]
  language: string | null
  coverImageUrl: string | null
  price: number
  salePrice: number | null
  ratingSummary: BookRatingSummary
  previewText: string
  promotionalVideo: { url: string; durationSeconds: number } | null
  audioPreview: { url: string; durationSeconds: number } | null
  totalChapters: number
  chapters: {
    chapterNumber: number
    title: string
    summary?: string
    formats: { text: boolean; audio: boolean; video: boolean }
  }[]
}
