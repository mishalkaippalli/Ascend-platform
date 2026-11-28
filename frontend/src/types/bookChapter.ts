export interface CreateBookChapterDTO {
  chapterNumber: number
  title: string
  summary?: string
  readingContent: string
}

export interface UpdateBookChapterDTO {
  title?: string
  summary?: string
  readingContent?: string
}

export interface BookChapterOverview {
  id: string
  chapterNumber: number
  title: string
  summary?: string
}

export interface ChapterMediaDownload {
  url: string
  durationSeconds: number
}

export interface BookChapterDetails {
  id: string
  bookId: string
  chapterNumber: number
  title: string
  summary?: string
  readingContent: string
  media: {
    audio: ChapterMediaDownload | null
    video: ChapterMediaDownload | null
  }
  createdAt: string
  updatedAt: string
}

// Create and update endpoints currently return the chapter's
// MongoDB document shape. The management UI only needs these fields.
export interface BookChapterMutationResult {
  _id: string
  chapterNumber: number
  title: string
  summary?: string
}

// export interface ChapterMediaAsset {
//   key: string
//   contentType: string
//   contentLength: number
//   durationSeconds: number
// }

// export interface BookChapter {
//   _id: string
//   bookId: string
//   chapterNumber: number
//   title: string
//   summary?: string
//   readingContent: string
//   media?: {
//     audio?: ChapterMediaAsset
//     video?: ChapterMediaAsset
//   }
//   createdAt?: string
//   updatedAt?: string
// }

export interface BookChapterApiResponse<T> {
  success: boolean
  message: string
  data: T
}