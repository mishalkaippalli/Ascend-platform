export interface IGetPublishedBooksQueryDTO {
  page: number;
  limit: number;
}

// Fields shared by the public homepage and Explore book cards.
export interface IPublishedBookListItemDTO {
  id: string;
  slug: string;
  title: string;
  authorNames: string[];
  categories: { id: string; name: string }[];
  language: string | null;
  coverImageUrl: string | null;
  price: number;
  salePrice: number | null;
}

export interface IGetPublishedBooksResultDTO {
  books: IPublishedBookListItemDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
