export interface CreateBookDTO {
  title: string
  description: string
  authorIds: string[]
  categoryIds: string[]
  price: number
  salePrice?: number
  language: string
  previewText?: string
}

// Send null to remove a saved sale price when editing a book.
export type UpdateBookDTO = Partial<Omit<CreateBookDTO, 'salePrice'>> & {
  salePrice?: number | null
}

// The API returns these fields after creating a draft.
export interface CreateBookResponse {
  success: boolean
  message: string
  data: {
    id: string
    title: string
    slug: string
    status: 'draft'
  }
}

// The API returns these fields after updating an existing draft.
export interface UpdateBookResponse {
  success: boolean
  message: string
  data: {
    id: string
    title: string
    slug: string
    status: 'draft' | 'rejected'
    salePrice: number | null
    updatedAt: string
  }
}


// Returned after the publisher submits a draft for admin verification.
export interface SubmitBookResponse {
  success: boolean
  message: string
  data: {
    id: string
    title: string
    slug: string
    status: 'pending_review'
    submittedAt: string
    submissionCount: number
  }
}

export interface DeleteBookResponse {
  success: boolean
  message: string
  data: {
    bookId: string
    deletedChapterCount: number
    mediaCleanup: 'scheduled' | 'not_required'
  }
}
