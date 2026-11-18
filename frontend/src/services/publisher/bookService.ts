import api from '../api/axios'
import type {
  PublicCategory,
  GetCategoriesResponse,
} from '../../types/category'
import type {
  CreateBookDTO,
  CreateBookResponse,
  UpdateBookResponse,
  SubmitBookResponse,
} from '../../types/book'

// Fetch active categories for the category selector.
export async function getBookCategories(): Promise<PublicCategory[]> {
  const response = await api.get<GetCategoriesResponse>('/categories')

  return response.data.data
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
  data: CreateBookDTO,
): Promise<UpdateBookResponse['data']> {
  const response = await api.patch<UpdateBookResponse>(
    `/books/${bookId}`,
    data,
  )

  return response.data.data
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



// import api from '../api/axios'
// import type {
//   PublicCategory,
//   GetCategoriesResponse,
// } from '../../types/category'
// import type {
//   CreateBookDTO,
//   CreateBookResponse,
// } from '../../types/book'

// // Fetch active categories for the category selector.
// export async function getBookCategories(): Promise<PublicCategory[]> {
//   const response = await api.get<GetCategoriesResponse>('/categories')

//   return response.data.data
// }

// // Create a book draft for the authenticated publisher.
// export async function createBook(
//   data: CreateBookDTO,
// ): Promise<CreateBookResponse['data']> {
//   const response = await api.post<CreateBookResponse>(
//     '/books/create',
//     data,
//   )

//   return response.data.data
// }
