export interface ISaveBookRatingReviewDTO {
  rating: number;
  reviewText?: string;
}

export interface IBookRatingReviewDTO {
  id: string;
  bookId: string;
  rating: number;
  reviewText: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IPublicBookReviewDTO extends IBookRatingReviewDTO {
  reviewerName: string;
}

export interface IGetBookReviewsQueryDTO {
  page: number;
  limit: number;
}

export interface IBookRatingSummaryDTO {
  averageRating: number | null;
  totalRatings: number;
}

export interface IGetBookReviewsResultDTO {
  reviews: IPublicBookReviewDTO[];
  summary: IBookRatingSummaryDTO;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
