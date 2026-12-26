import axios from 'axios'
import api from '../api/axios'
import { optimizeBookCover } from './optimizeBookCover'
import type { BookCoverCrop } from '../../utils/bookCoverCrop'
import type {
  BookAssetType,
  CompleteBookAssetUploadDTO,
  CompleteBookAssetUploadResponse,
  PresignedBookAssetUpload,
} from '../../types/bookAsset'

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
}

// Keep the allowed MIME types aligned with book-asset.validator.ts in the backend.
const allowedContentTypes: Record<BookAssetType, string[]> = {
  coverImage: ['image/jpeg', 'image/png', 'image/webp'],
  promotionalVideo: ['video/mp4'],
  audioPreview: ['audio/mpeg'],
}

// Browsers normally provide File.type. The extension fallback handles files
// where the browser leaves File.type empty or reports a generic MIME type.
const contentTypeByExtension: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp4: 'video/mp4',
  mp3: 'audio/mpeg',
}

function resolveContentType(
  assetType: BookAssetType,
  file: File,
): string {
  const browserContentType = file.type.toLowerCase()

  if (allowedContentTypes[assetType].includes(browserContentType)) {
    return browserContentType
  }

  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const inferredContentType = contentTypeByExtension[extension]

  if (
    inferredContentType &&
    allowedContentTypes[assetType].includes(inferredContentType)
  ) {
    return inferredContentType
  }

  throw new Error('This file format is not supported for the selected media type.')
}

// A separate Axios instance is intentionally used for S3. It has no backend
// authentication interceptor, so the publisher Bearer token is not sent to S3.
const s3UploadClient = axios.create({
  withCredentials: false,
})

export async function uploadBookAsset(
  bookId: string,
  assetType: BookAssetType,
  file: File,
  durationSeconds?: number,
  onProgress?: (progress: number) => void,
  crop?: BookCoverCrop,
): Promise<CompleteBookAssetUploadResponse & { uploadedFile: File }> {
  if (!file.size) {
    throw new Error('The selected file is empty.')
  }

  const originalContentType = resolveContentType(assetType, file)
  const uploadFile = assetType === 'coverImage' ? await optimizeBookCover(file, crop) : file
  const contentType = uploadFile === file ? originalContentType : uploadFile.type

  // Step 1: Ask our authenticated backend for a presigned S3 upload URL.
  const uploadUrlResponse = await api.post<ApiResponse<PresignedBookAssetUpload>>(
    `/books/${bookId}/assets/upload-url`,
    {
      assetType,
      contentType,
    },
  )

  const { uploadUrl, key } = uploadUrlResponse.data.data

  // Step 2: Upload the raw File bytes directly to S3. Do not use FormData.
  await s3UploadClient.put(uploadUrl, uploadFile, {
    headers: {
      'Content-Type': contentType,
    },
    withCredentials: false,
    onUploadProgress: (event) => {
      if (event.total && onProgress) {
        const progress = Math.round((event.loaded / event.total) * 95)
        onProgress(Math.min(95, Math.max(0, progress)))
      }
    },
  })

  // The S3 transfer has finished; leave room in the progress bar while the
  // backend verifies the object and records its metadata.
  onProgress?.(98)

  // Step 3: Confirm the upload through our authenticated backend.
  let completionPayload: CompleteBookAssetUploadDTO

  if (assetType === 'coverImage') {
    completionPayload = {
      assetType,
      key,
    }
  } else {
    if (
      durationSeconds === undefined ||
      !Number.isInteger(durationSeconds) ||
      durationSeconds <= 0
    ) {
      throw new Error('A valid media duration is required for video and audio.')
    }

    completionPayload = {
      assetType,
      key,
      durationSeconds,
    }
  }

  const completionResponse = await api.post<
    ApiResponse<CompleteBookAssetUploadResponse>
  >(`/books/${bookId}/assets/complete`, completionPayload)

  onProgress?.(100)
  return { ...completionResponse.data.data, uploadedFile: uploadFile }
}
