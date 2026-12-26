import type { PublishedBook, PublishedBooksResult } from './publicBook'

export interface MyBooksItem {
  bookId: string
  accessGrantedAt: string
  book: Pick<PublishedBook, 'title' | 'authorNames' | 'coverImageUrl'> | null
}

export interface MyBooksResult {
  items: MyBooksItem[]
  pagination: PublishedBooksResult['pagination']
}
