import type { PublishedBook, PublishedBooksResult } from './publicBook'

export interface WishlistItem {
  bookId: string
  savedAt: string
  book: PublishedBook | null
}

export interface WishlistResult {
  items: WishlistItem[]
  pagination: PublishedBooksResult['pagination']
}

export interface WishlistStatusResult {
  savedBookIds: string[]
}

export interface SavedWishlistItem {
  bookId: string
  saved: true
}
