import type { PublishedBook, PublishedBookDetails } from './publicBook'

export interface PurchasedBookOverview
  extends Pick<PublishedBook, 'title' | 'authorNames' | 'coverImageUrl'> {
  bookId: string
  chapters: PublishedBookDetails['chapters']
}
