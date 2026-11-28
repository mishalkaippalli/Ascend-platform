import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  AlertCircle,
  AudioLines,
  CheckCircle,
  RefreshCw,
  Upload,
  Video,
} from 'lucide-react'
import axios from 'axios'

import { uploadChapterMedia } from '../../../services/publisher/chapterAssetService'
import type { ChapterMediaType } from '../../../types/chapterAsset'

type MediaUploadItem = {
  selectedFile: File | null
  selectedPreviewUrl: string | null
  uploadedFileName: string | null
  uploadedPreviewUrl: string | null
  durationSeconds: number | null
  isUploading: boolean
  progress: number
  error: string
}

type MediaStates = Record<ChapterMediaType, MediaUploadItem>

interface Props {
  bookId: string
  chapterNumber: number
}

const initialMediaItem = (): MediaUploadItem => ({
  selectedFile: null,
  selectedPreviewUrl: null,
  uploadedFileName: null,
  uploadedPreviewUrl: null,
  durationSeconds: null,
  isUploading: false,
  progress: 0,
  error: '',
})

const initialMediaStates = (): MediaStates => ({
  audio: initialMediaItem(),
  video: initialMediaItem(),
})

const mediaCards = [
  {
    type: 'audio' as const,
    title: 'Chapter audio',
    description: 'Upload the audio version of this chapter.',
    accept: 'audio/mpeg,.mp3',
    chooseLabel: 'Choose MP3',
  },
  {
    type: 'video' as const,
    title: 'Chapter video',
    description: 'Upload the video version of this chapter.',
    accept: 'video/mp4,.mp4',
    chooseLabel: 'Choose MP4',
  },
]

function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message

    if (typeof message === 'string' && message.trim()) {
      return message
    }

    if (!error.response) {
      return 'Unable to connect. Check your internet connection and try again.'
    }

    return 'The upload could not be completed. Please try again.'
  }

  if (error instanceof Error) {
    return error.message
  }

  return 'Something went wrong while uploading this media.'
}

// Extract duration using the browser's media metadata API.
function readMediaDuration(
  file: File,
  mediaType: ChapterMediaType,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const previewUrl = URL.createObjectURL(file)

    const media = mediaType === 'video'
      ? document.createElement('video')
      : document.createElement('audio')

    media.preload = 'metadata'

    media.onloadedmetadata = () => {
      const duration = media.duration

      URL.revokeObjectURL(previewUrl)
      media.removeAttribute('src')
      media.load()

      if (!Number.isFinite(duration) || duration <= 0) {
        reject(new Error('Could not read a valid duration from this media file.'))
        return
      }

      resolve(Math.ceil(duration))
    }

    media.onerror = () => {
      URL.revokeObjectURL(previewUrl)
      media.removeAttribute('src')
      media.load()

      reject(
        new Error('The selected media file could not be read. Please choose another file.'),
      )
    }

    media.src = previewUrl
  })
}

export default function ChapterMediaManagement({
  bookId,
  chapterNumber,
}: Props) {
  const [media, setMedia] = useState<MediaStates>(initialMediaStates)

  // Keep track of temporary browser URLs so they can be released.
  const objectUrls = useRef<Set<string>>(new Set())

  useEffect(() => {
    const urls = objectUrls.current

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
      urls.clear()
    }
  }, [])

  function createPreviewUrl(file: File): string {
    const url = URL.createObjectURL(file)
    objectUrls.current.add(url)
    return url
  }

  function releasePreviewUrl(url: string | null) {
    if (!url) return

    URL.revokeObjectURL(url)
    objectUrls.current.delete(url)
  }

  function handleFileSelection(
    mediaType: ChapterMediaType,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0]

    // Allows the user to select the same file again later.
    event.target.value = ''

    if (!file) return

    if (media[mediaType].isUploading) return

    if (media[mediaType].selectedPreviewUrl) {
      releasePreviewUrl(media[mediaType].selectedPreviewUrl)
    }

    const previewUrl = createPreviewUrl(file)

    setMedia((current) => ({
      ...current,
      [mediaType]: {
        ...current[mediaType],
        selectedFile: file,
        selectedPreviewUrl: previewUrl,
        progress: 0,
        error: '',
      },
    }))
  }

  async function handleUpload(mediaType: ChapterMediaType) {
    const currentMedia = media[mediaType]
    const file = currentMedia.selectedFile

    if (!file || currentMedia.isUploading) return

    setMedia((current) => ({
      ...current,
      [mediaType]: {
        ...current[mediaType],
        isUploading: true,
        progress: 0,
        error: '',
      },
    }))

    try {
      // Read duration before starting the S3 upload.
      const durationSeconds = await readMediaDuration(file, mediaType)

      await uploadChapterMedia(
        bookId,
        chapterNumber,
        mediaType,
        file,
        durationSeconds,
        (progress) => {
          setMedia((current) => ({
            ...current,
            [mediaType]: {
              ...current[mediaType],
              progress,
            },
          }))
        },
      )

      // Keep the browser preview available while this component stays mounted.
      const previewUrl =
        currentMedia.selectedPreviewUrl ?? createPreviewUrl(file)

      // Release the previous local preview only after replacement succeeds.
      if (
        currentMedia.uploadedPreviewUrl &&
        currentMedia.uploadedPreviewUrl !== previewUrl
      ) {
        releasePreviewUrl(currentMedia.uploadedPreviewUrl)
      }

      setMedia((current) => ({
        ...current,
        [mediaType]: {
          selectedFile: null,
          selectedPreviewUrl: null,
          uploadedFileName: file.name,
          uploadedPreviewUrl: previewUrl,
          durationSeconds,
          isUploading: false,
          progress: 100,
          error: '',
        },
      }))
    } catch (error) {
      setMedia((current) => ({
        ...current,
        [mediaType]: {
          ...current[mediaType],
          isUploading: false,
          error: getApiErrorMessage(error),
        },
      }))
    }
  }

  return (
    <div className="mt-5 space-y-4 border-t border-border pt-5">
      <div>
        <h4 className="font-semibold">Chapter media</h4>
        <p className="mt-1 text-sm text-secondary">
          Upload optional audio and video content for Chapter {chapterNumber}.
        </p>
      </div>

      {mediaCards.map((card) => {
        const item = media[card.type]

        const previewUrl =
          item.selectedPreviewUrl ?? item.uploadedPreviewUrl

        const isReplacement = Boolean(item.uploadedFileName)

        const Icon = card.type === 'audio' ? AudioLines : Video

        const inputId =
          `chapter-${bookId}-${chapterNumber}-${card.type}`

        return (
          <div
            key={card.type}
            className="rounded-xl border border-border bg-surface p-4"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-background p-2.5 text-accent">
                <Icon className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <h5 className="font-medium">{card.title}</h5>

                <p className="mt-1 text-sm text-secondary">
                  {card.description}
                </p>
              </div>

              <span className="rounded-full border border-border px-3 py-1 text-xs text-secondary">
                Optional
              </span>
            </div>

            {previewUrl && (
              <div className="mt-4 rounded-lg border border-border bg-background p-3">
                {card.type === 'audio' ? (
                  <audio
                    src={previewUrl}
                    controls
                    className="w-full"
                  />
                ) : (
                  <video
                    src={previewUrl}
                    controls
                    className="max-h-64 w-full rounded-md"
                  />
                )}
              </div>
            )}

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                {item.selectedFile ? (
                  <p className="break-all text-sm font-medium">
                    Selected: {item.selectedFile.name}
                  </p>
                ) : item.uploadedFileName ? (
                  <p className="break-all text-sm font-medium text-success">
                    <CheckCircle className="mr-1 inline h-4 w-4" />
                    Uploaded: {item.uploadedFileName}
                  </p>
                ) : (
                  <p className="text-sm text-secondary">
                    No file uploaded yet.
                  </p>
                )}

                {item.durationSeconds !== null && (
                  <p className="mt-1 text-xs text-secondary">
                    Duration: {item.durationSeconds} seconds
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                <input
                  id={inputId}
                  type="file"
                  accept={card.accept}
                  disabled={item.isUploading}
                  onChange={(event) =>
                    handleFileSelection(card.type, event)
                  }
                  className="sr-only"
                />

                <label
                  htmlFor={inputId}
                  className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium transition hover:bg-background ${
                    item.isUploading
                      ? 'pointer-events-none opacity-50'
                      : ''
                  }`}
                >
                  <Upload className="h-4 w-4" />
                  {item.selectedFile
                    ? 'Choose another'
                    : isReplacement
                      ? 'Replace file'
                      : card.chooseLabel}
                </label>

                {item.selectedFile && (
                  <button
                    type="button"
                    onClick={() => void handleUpload(card.type)}
                    disabled={item.isUploading}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {item.isUploading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" />
                        {isReplacement
                          ? 'Upload replacement'
                          : 'Upload file'}
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {item.isUploading && (
              <div className="mt-4" aria-live="polite">
                <div className="mb-1 flex justify-between text-xs text-secondary">
                  <span>Uploading to private storage...</span>
                  <span>{item.progress}%</span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-200"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              </div>
            )}

            {item.error && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 text-sm text-error"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{item.error}</p>
              </div>
            )}

            {item.uploadedFileName &&
              !item.selectedFile &&
              !item.isUploading &&
              !item.error && (
                <p className="mt-3 text-xs text-success">
                  This media has been saved to the chapter.
                </p>
              )}

            {item.selectedFile && item.uploadedFileName && (
              <p className="mt-3 text-xs text-secondary">
                The previously uploaded media remains saved until this
                replacement upload succeeds.
              </p>
            )}
          </div>
        )
      })}

      <p className="text-xs text-secondary">
        Chapter media is stored privately. The previews shown here use
        your locally selected files, not public S3 URLs.
      </p>
    </div>
  )
}