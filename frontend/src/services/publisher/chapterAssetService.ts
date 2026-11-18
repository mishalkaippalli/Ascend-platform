import axios from 'axios'
import api from '../api/axios'

import type {
  ChapterMediaType,
  CompleteChapterMediaUploadDTO,
  PresignedChapterMediaUpload,
} from '../../types/chapterAsset'

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
}

const allowedContentTypes: Record<ChapterMediaType, string> = {
  audio: 'audio/mpeg',
  video: 'video/mp4',
}

const contentTypeByExtension: Record<string, string> = {
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
}

function resolveContentType(
  mediaType: ChapterMediaType,
  file: File,
): string {
  const browserContentType = file.type.toLowerCase()

  if (browserContentType === allowedContentTypes[mediaType]) {
    return browserContentType
  }

  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const inferredContentType = contentTypeByExtension[extension]

  if (inferredContentType === allowedContentTypes[mediaType]) {
    return inferredContentType
  }

  throw new Error('This file format is not supported for the selected media type.')
}

// Separate Axios instance for S3 uploads.
// It does not attach our backend authentication token.
const s3UploadClient = axios.create({
  withCredentials: false,
})

export async function uploadChapterMedia(
  bookId: string,
  chapterNumber: number,
  mediaType: ChapterMediaType,
  file: File,
  durationSeconds: number,
  onProgress?: (progress: number) => void,
): Promise<void> {
  if (!file.size) {
    throw new Error('The selected file is empty.')
  }

  if (
    !Number.isInteger(chapterNumber) ||
    chapterNumber <= 0
  ) {
    throw new Error('Invalid chapter number.')
  }

  if (
    !Number.isInteger(durationSeconds) ||
    durationSeconds <= 0
  ) {
    throw new Error('A valid media duration is required.')
  }

  const contentType = resolveContentType(mediaType, file)

  // Step 1: Request a presigned URL from the backend.
  const uploadUrlResponse = await api.post<
    ApiResponse<PresignedChapterMediaUpload>
  >(
    `/books/${bookId}/chapters/${chapterNumber}/media/upload-url`,
    {
      mediaType,
    },
  )

  const { uploadUrl, key } = uploadUrlResponse.data.data

  // Step 2: Upload the raw file directly to S3.
  await s3UploadClient.put(uploadUrl, file, {
    headers: {
      'Content-Type': contentType,
    },
    withCredentials: false,
    onUploadProgress: (event) => {
      if (event.total && onProgress) {
        const progress = Math.round(
          (event.loaded / event.total) * 95,
        )

        onProgress(Math.min(95, Math.max(0, progress)))
      }
    },
  })

  onProgress?.(98)

  // Step 3: Confirm the upload with the backend.
  const completionPayload: CompleteChapterMediaUploadDTO = {
    mediaType,
    key,
    durationSeconds,
  }

  await api.post<ApiResponse<unknown>>(
    `/books/${bookId}/chapters/${chapterNumber}/media/complete`,
    completionPayload,
  )
  onProgress?.(100)
}