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
