import api from '../api/axios'
import type {
  PublicCategory,
  GetCategoriesResponse,
} from '../../types/category'
import type {
  CreateBookDTO,
  CreateBookResponse,
  DeleteBookResponse,
  UpdateBookDTO,
  UpdateBookResponse,
  SubmitBookResponse,
} from '../../types/book'
import type {
  GetPublisherBooksParams,
  GetPublisherBooksResponse,
  GetPublisherBookDetailsResponse,
  PublisherBookDetails,
} from '../../types/publisherBook'


// Fetch active categories for the category selector.
export async function getBookCategories(): Promise<PublicCategory[]> {
  const response = await api.get<GetCategoriesResponse>('/categories')

  return response.data.data
}

// Retrieve books belonging to the authenticated publisher.
export async function getPublisherBooks(
  params: GetPublisherBooksParams = {},
): Promise<GetPublisherBooksResponse['data']> {
  const { data: apiResponse } =
    await api.get<GetPublisherBooksResponse>(
      '/publishers/me/books',
      {
        params,
      },
    )

  return apiResponse.data
}

// Create a book draft for the authenticated publisher.
export async function createBook(
  data: CreateBookDTO,
): Promise<CreateBookResponse['data']> {
  const response = await api.post<CreateBookResponse>(
    '/books/create',
    data,
  )

  return response.data.data
}

// Update the information of an existing draft instead of creating another book.
export async function updateBook(
  bookId: string,
  data: UpdateBookDTO,
): Promise<UpdateBookResponse['data']> {
  const response = await api.patch<UpdateBookResponse>(
    `/books/${bookId}`,
    data,
  )

  return response.data.data
}


export async function deleteBook(
  bookId: string,
): Promise<DeleteBookResponse['data']> {
  const { data } = await api.delete<DeleteBookResponse>(`/books/${bookId}`)
  return data.data
}

// Submit a completed draft for admin verification.
export async function submitBook(
  bookId: string,
): Promise<SubmitBookResponse['data']> {
  const response = await api.post<SubmitBookResponse>(
    `/books/${bookId}/submit`,
  )

  return response.data.data
}

// Retrieve complete details of a book owned by the authenticated publisher.
export async function getPublisherBookDetails(
  bookId: string,
): Promise<PublisherBookDetails> {
  const response =
    await api.get<GetPublisherBookDetailsResponse>(
      `/publishers/me/books/${bookId}`,
    )

  return response.data.data
}
