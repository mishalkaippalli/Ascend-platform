import type { PublishedBook } from './publicBook'

export interface CartItem {
  bookId: string
  addedAt: string
  book: PublishedBook | null
  unitPriceInPaise: number | null
}

export interface CartResult {
  items: CartItem[]
  subtotalInPaise: number
}

export interface AddedCartItem {
  bookId: string
  inCart: true
}
