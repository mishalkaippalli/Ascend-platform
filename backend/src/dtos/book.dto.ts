export interface ICreateBookDTO {
  title: string;
  description: string;
  authorIds: string[];
  categoryIds: string[];

  // Publishers enter prices in rupees; the service converts them to paise.
  price: number;
  salePrice?: number;

  language: string;
  previewText?: string;
}

export interface IUpdateBookDTO {
  title?: string;
  description?: string;
  authorIds?: string[];
  categoryIds?: string[];

  // Publishers enter prices in rupees.
  price?: number;
  salePrice?: number;

  language?: string;
  previewText?: string;
}