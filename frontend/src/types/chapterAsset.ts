export type ChapterMediaType = 'audio' | 'video'

export interface PresignedChapterMediaUpload {
  uploadUrl: string
  key: string
  expiresIn: number
}

export interface CompleteChapterMediaUploadDTO {
  mediaType: ChapterMediaType
  key: string
  durationSeconds: number
}