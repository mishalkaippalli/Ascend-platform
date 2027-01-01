export interface BookRatingReview {
  id: string
  bookId: string
  rating: number
  reviewText: string | null
  createdAt: string
  updatedAt: string
}

export interface SaveBookRatingReview {
  rating: number
  reviewText?: string
}

export interface PublicBookReview extends BookRatingReview {
  reviewerName: string
}

export interface BookReviewsQuery {
  page: number
  limit: number
}

export interface BookRatingSummary {
  averageRating: number | null
  totalRatings: number
}

export interface BookReviewsResult {
  reviews: PublicBookReview[]
  summary: BookRatingSummary
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
