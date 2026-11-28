import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  AlertCircle,
  AudioLines,
  CheckCircle,
  Image as ImageIcon,
  RefreshCw,
  Upload,
  Video,
} from 'lucide-react'
import axios from 'axios'
import { uploadBookAsset } from '../../../services/publisher/bookAssetService'
import type { BookAssetType } from '../../../types/bookAsset'

type MediaKind = 'image' | 'video' | 'audio'

interface UploadedAsset {
  key: string
  fileName: string
  previewUrl: string
  durationSeconds?: number
}

interface ExistingBookAsset {
  url: string
  durationSeconds?: number
}

type InitialBookAssets = Partial<Record<BookAssetType, ExistingBookAsset | null>>

interface AssetUploadState {
  existingAsset: ExistingBookAsset | null
  selectedFile: File | null
  selectedPreviewUrl: string | null
  uploadedAsset: UploadedAsset | null
  isUploading: boolean
  progress: number
  error: string
}

type AssetStates = Record<BookAssetType, AssetUploadState>

const initialAssetState = (
  existingAsset: ExistingBookAsset | null = null,
): AssetUploadState => ({
  existingAsset,
  selectedFile: null,
  selectedPreviewUrl: null,
  uploadedAsset: null,
  isUploading: false,
  progress: 0,
  error: '',
})

const initialAssetStates = (initialAssets?: InitialBookAssets): AssetStates => ({
  coverImage: initialAssetState(initialAssets?.coverImage ?? null),
  promotionalVideo: initialAssetState(initialAssets?.promotionalVideo ?? null),
  audioPreview: initialAssetState(initialAssets?.audioPreview ?? null),
})

const assetCards: Array<{
  type: BookAssetType
  title: string
  description: string
  required: boolean
  kind: MediaKind
  accept: string
  chooseLabel: string
}> = [
  {
    type: 'coverImage',
    title: 'Book cover image',
    description: 'Upload the cover displayed to readers.',
    required: true,
    kind: 'image',
    accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp',
    chooseLabel: 'Choose image',
  },
  {
    type: 'promotionalVideo',
    title: 'Promotional video',
    description: 'Introduce your book with a short video.',
    required: true,
    kind: 'video',
    accept: 'video/mp4,.mp4',
    chooseLabel: 'Choose video',
  },
  {
    type: 'audioPreview',
    title: 'Promotional audio preview',
    description: 'Let readers listen to a sample of your book.',
    required: true,
    kind: 'audio',
    accept: 'audio/mpeg,.mp3',
    chooseLabel: 'Choose audio',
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

  return 'Something went wrong while uploading this file.'
}

// Read media metadata in the browser. The backend expects a positive integer
// number of seconds, so we round a valid duration up using Math.ceil().
function readMediaDuration(file: File, kind: 'video' | 'audio'): Promise<number> {
  return new Promise((resolve, reject) => {
    const previewUrl = URL.createObjectURL(file)
    const media = kind === 'video'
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
      reject(new Error('The selected media file could not be read. Please choose another file.'))
    }

    media.src = previewUrl
  })
}

interface Props {
  bookId: string
  initialAssets?: InitialBookAssets
  readOnly?: boolean
  onRequiredAssetsChange?: (status: Record<BookAssetType, boolean>) => void
}

export default function BookMediaManagement({
  bookId,
  initialAssets,
  readOnly = false,
  onRequiredAssetsChange,
}: Props) {
  // The parent mounts this component after book details load and keys it by book ID.
  // This initializes the media cards with the signed URLs returned by the details API.
  const [assets, setAssets] = useState<AssetStates>(() =>
    initialAssetStates(initialAssets),
  )
  const completedRequiredAssets = assetCards.filter(
    (card) => card.required && Boolean(
      assets[card.type].uploadedAsset || assets[card.type].existingAsset,
    ),
  ).length
  const totalRequiredAssets = assetCards.filter((card) => card.required).length
  const objectUrls = useRef<Set<string>>(new Set())

  // Let the parent know which required assets have been fully confirmed by the backend.
  useEffect(() => {
    onRequiredAssetsChange?.({
      coverImage: Boolean(assets.coverImage.uploadedAsset || assets.coverImage.existingAsset),
      promotionalVideo: Boolean(assets.promotionalVideo.uploadedAsset || assets.promotionalVideo.existingAsset),
      audioPreview: Boolean(assets.audioPreview.uploadedAsset || assets.audioPreview.existingAsset),
    })
  }, [assets, onRequiredAssetsChange])

  // Release browser-created preview URLs when the component is removed.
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
    assetType: BookAssetType,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    if (assets[assetType].isUploading) return

    if (assets[assetType].selectedPreviewUrl) {
      releasePreviewUrl(assets[assetType].selectedPreviewUrl)
    }

    const previewUrl = createPreviewUrl(file)

    setAssets((current) => ({
      ...current,
      [assetType]: {
        ...current[assetType],
        selectedFile: file,
        selectedPreviewUrl: previewUrl,
        progress: 0,
        error: '',
      },
    }))
  }

  async function handleUpload(assetType: BookAssetType, kind: MediaKind) {
    const currentAsset = assets[assetType]
    const file = currentAsset.selectedFile

    if (!file || currentAsset.isUploading) return

    setAssets((current) => ({
      ...current,
      [assetType]: {
        ...current[assetType],
        isUploading: true,
        progress: 0,
        error: '',
      },
    }))

    try {
      // Audio and video duration must be sent during the completion request.
      const durationSeconds = kind === 'image'
        ? undefined
        : await readMediaDuration(file, kind)

      const result = await uploadBookAsset(
        bookId,
        assetType,
        file,
        durationSeconds,
        (progress) => {
          setAssets((current) => ({
            ...current,
            [assetType]: {
              ...current[assetType],
              progress,
            },
          }))
        },
      )

      const selectedPreviewUrl = currentAsset.selectedPreviewUrl
      const previewUrl = selectedPreviewUrl ?? createPreviewUrl(file)
      const previousUploadedUrl = currentAsset.uploadedAsset?.previewUrl

      if (previousUploadedUrl && previousUploadedUrl !== previewUrl) {
        releasePreviewUrl(previousUploadedUrl)
      }

      setAssets((current) => ({
        ...current,
        [assetType]: {
          selectedFile: null,
          selectedPreviewUrl: null,
          existingAsset: null,
          uploadedAsset: {
            key: result.key,
            fileName: file.name,
            // Keep a local preview for this session. A fresh details request
            // will provide a new signed URL after the page is reopened.
            previewUrl,
            ...(durationSeconds !== undefined ? { durationSeconds } : {}),
          },
          isUploading: false,
          progress: 100,
          error: '',
        },
      }))
    } catch (error) {
      setAssets((current) => ({
        ...current,
        [assetType]: {
          ...current[assetType],
          isUploading: false,
          error: getApiErrorMessage(error),
        },
      }))
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-7">
      <div className="mb-6">
        <p className="text-sm font-medium text-accent">Step 2</p>
        <h2 className="mt-1 text-xl font-semibold">Book media</h2>
        <p className="mt-2 max-w-2xl text-sm text-secondary">
          Add the public media assets readers will see on your book page. Each
          file is uploaded directly to storage and then confirmed with Ascend.
        </p>
      </div>

      <div className="mb-5 rounded-xl border border-border bg-background p-4" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">Required assets uploaded</p>
          <p className="text-sm font-semibold tabular-nums">
            {completedRequiredAssets} of {totalRequiredAssets}
          </p>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-200"
            style={{ width: `${(completedRequiredAssets / totalRequiredAssets) * 100}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-secondary">
          Upload all required assets before submitting this book for verification.
        </p>
      </div>

      <div className="space-y-5">
        {assetCards.map((card) => {
          const asset = assets[card.type]
          const previewUrl =
            asset.selectedPreviewUrl ??
            asset.uploadedAsset?.previewUrl ??
            asset.existingAsset?.url
          const hasSavedAsset = Boolean(asset.uploadedAsset || asset.existingAsset)
          const isReplacement = hasSavedAsset
          const Icon = card.kind === 'image'
            ? ImageIcon
            : card.kind === 'video'
              ? Video
              : AudioLines

          return (
            <div
              key={card.type}
              className="rounded-xl border border-border bg-background p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="rounded-lg bg-surface p-2.5 text-accent">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{card.title}</h3>
                    <p className="mt-1 text-sm text-secondary">{card.description}</p>
                  </div>
                </div>

                <span
                  className={card.required
                    ? 'rounded-full bg-warning/10 px-3 py-1 text-xs font-medium text-warning'
                    : 'rounded-full border border-border px-3 py-1 text-xs text-secondary'}
                >
                  {card.required ? 'Required' : 'Optional'}
                </span>
              </div>

              {previewUrl && (
                <div className="mt-4 overflow-hidden rounded-lg border border-border bg-surface p-3">
                  {card.kind === 'image' && (
                    <img
                      src={previewUrl}
                      alt="Selected book cover preview"
                      className="mx-auto max-h-64 max-w-full rounded-md object-contain"
                    />
                  )}
                  {card.kind === 'video' && (
                    <video src={previewUrl} controls className="max-h-72 w-full rounded-md" />
                  )}
                  {card.kind === 'audio' && (
                    <audio src={previewUrl} controls className="w-full" />
                  )}
                </div>
              )}

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  {asset.selectedFile ? (
                    <p className="break-all text-sm font-medium">
                      Selected: {asset.selectedFile.name}
                    </p>
                  ) : asset.uploadedAsset ? (
                    <p className="break-all text-sm font-medium text-success">
                      <CheckCircle className="mr-1 inline h-4 w-4" />
                      Uploaded: {asset.uploadedAsset.fileName}
                    </p>
                  ) : asset.existingAsset ? (
                    <p className="text-sm font-medium text-success">
                      <CheckCircle className="mr-1 inline h-4 w-4" />
                      Existing media saved to this book
                    </p>
                  ) : (
                    <p className="text-sm text-secondary">No file uploaded yet.</p>
                  )}

                  {(asset.uploadedAsset?.durationSeconds ?? asset.existingAsset?.durationSeconds) !== undefined && !asset.selectedFile && (
                    <p className="mt-1 text-xs text-secondary">
                      Duration: {asset.uploadedAsset?.durationSeconds ?? asset.existingAsset?.durationSeconds} seconds
                    </p>
                  )}
                </div>

                {!readOnly && (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <input
                      id={`book-asset-${card.type}`}
                      type="file"
                      accept={card.accept}
                      required={card.required}
                      aria-required={card.required}
                      disabled={asset.isUploading}
                      onChange={(event) => handleFileSelection(card.type, event)}
                      className="sr-only"
                    />
                    <label
                      htmlFor={`book-asset-${card.type}`}
                      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium transition hover:bg-surface ${asset.isUploading ? 'pointer-events-none opacity-50' : ''}`}
                    >
                      <Upload className="h-4 w-4" />
                      {asset.selectedFile ? 'Choose another' : isReplacement ? 'Replace file' : card.chooseLabel}
                    </label>

                    {asset.selectedFile && (
                      <button
                        type="button"
                        onClick={() => void handleUpload(card.type, card.kind)}
                        disabled={asset.isUploading}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {asset.isUploading ? (
                          <>
                            <RefreshCw className="h-4 w-4 animate-spin" />
                            Uploading...
                          </>
                        ) : (
                          <>
                            <Upload className="h-4 w-4" />
                            {isReplacement ? 'Upload replacement' : 'Upload file'}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {asset.isUploading && (
                <div className="mt-4" aria-live="polite">
                  <div className="mb-1 flex justify-between text-xs text-secondary">
                    <span>Uploading to storage...</span>
                    <span>{asset.progress}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-border">
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-200"
                      style={{ width: `${asset.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {asset.error && (
                <div role="alert" className="mt-3 flex items-start gap-2 text-sm text-error">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{asset.error}</p>
                </div>
              )}

              {asset.uploadedAsset && !asset.selectedFile && !asset.isUploading && !asset.error && (
                <p className="mt-3 text-xs text-success">
                  This media has been saved to the book draft.
                </p>
              )}

              {asset.selectedFile && asset.uploadedAsset && (
                <p className="mt-3 text-xs text-secondary">
                  The currently saved asset remains in place until this replacement upload succeeds.
                </p>
              )}
            </div>
          )
        })}
      </div>

      <p className="mt-5 text-xs text-secondary">
        {readOnly
          ? 'These are the media assets currently saved with this book.'
          : 'The cover image, promotional video and promotional audio preview are required before submitting this book. You can replace an uploaded file while the book is editable.'}
      </p>
    </section>
  )
}

// import { useEffect, useRef, useState, type ChangeEvent } from 'react'
// import {
//   AlertCircle,
//   AudioLines,
//   CheckCircle,
//   Image as ImageIcon,
//   RefreshCw,
//   Upload,
//   Video,
// } from 'lucide-react'
// import axios from 'axios'
// import { uploadBookAsset } from '../../../services/publisher/bookAssetService'
// import type { BookAssetType } from '../../../types/bookAsset'

// type MediaKind = 'image' | 'video' | 'audio'

// interface UploadedAsset {
//   key: string
//   fileName: string
//   previewUrl: string
//   durationSeconds?: number
// }

// interface AssetUploadState {
//   selectedFile: File | null
//   selectedPreviewUrl: string | null
//   uploadedAsset: UploadedAsset | null
//   isUploading: boolean
//   progress: number
//   error: string
// }

// type AssetStates = Record<BookAssetType, AssetUploadState>

// const initialAssetState = (): AssetUploadState => ({
//   selectedFile: null,
//   selectedPreviewUrl: null,
//   uploadedAsset: null,
//   isUploading: false,
//   progress: 0,
//   error: '',
// })

// const initialAssetStates = (): AssetStates => ({
//   coverImage: initialAssetState(),
//   promotionalVideo: initialAssetState(),
//   audioPreview: initialAssetState(),
// })

// const assetCards: Array<{
//   type: BookAssetType
//   title: string
//   description: string
//   required: boolean
//   kind: MediaKind
//   accept: string
//   chooseLabel: string
// }> = [
//   {
//     type: 'coverImage',
//     title: 'Book cover image',
//     description: 'Upload the cover displayed to readers.',
//     required: true,
//     kind: 'image',
//     accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp',
//     chooseLabel: 'Choose image',
//   },
//   {
//     type: 'promotionalVideo',
//     title: 'Promotional video',
//     description: 'Introduce your book with a short video.',
//     required: true,
//     kind: 'video',
//     accept: 'video/mp4,.mp4',
//     chooseLabel: 'Choose video',
//   },
//   {
//     type: 'audioPreview',
//     title: 'Promotional audio preview',
//     description: 'Let readers listen to a sample of your book.',
//     required: true,
//     kind: 'audio',
//     accept: 'audio/mpeg,.mp3',
//     chooseLabel: 'Choose audio',
//   },
// ]

// function getApiErrorMessage(error: unknown): string {
//   if (axios.isAxiosError(error)) {
//     const message = error.response?.data?.message

//     if (typeof message === 'string' && message.trim()) {
//       return message
//     }

//     if (!error.response) {
//       return 'Unable to connect. Check your internet connection and try again.'
//     }

//     return 'The upload could not be completed. Please try again.'
//   }

//   if (error instanceof Error) {
//     return error.message
//   }

//   return 'Something went wrong while uploading this file.'
// }

// // Read media metadata in the browser. The backend expects a positive integer
// // number of seconds, so we round a valid duration up using Math.ceil().
// function readMediaDuration(file: File, kind: 'video' | 'audio'): Promise<number> {
//   return new Promise((resolve, reject) => {
//     const previewUrl = URL.createObjectURL(file)
//     const media = kind === 'video'
//       ? document.createElement('video')
//       : document.createElement('audio')

//     media.preload = 'metadata'

//     media.onloadedmetadata = () => {
//       const duration = media.duration
//       URL.revokeObjectURL(previewUrl)
//       media.removeAttribute('src')
//       media.load()

//       if (!Number.isFinite(duration) || duration <= 0) {
//         reject(new Error('Could not read a valid duration from this media file.'))
//         return
//       }

//       resolve(Math.ceil(duration))
//     }

//     media.onerror = () => {
//       URL.revokeObjectURL(previewUrl)
//       media.removeAttribute('src')
//       media.load()
//       reject(new Error('The selected media file could not be read. Please choose another file.'))
//     }

//     media.src = previewUrl
//   })
// }

// interface Props {
//   bookId: string
//   onRequiredAssetsChange?: (status: Record<BookAssetType, boolean>) => void
// }

// export default function BookMediaManagement({
//   bookId,
//   onRequiredAssetsChange,
// }: Props) {
//   const [assets, setAssets] = useState<AssetStates>(initialAssetStates)
//   const completedRequiredAssets = assetCards.filter(
//     (card) => card.required && Boolean(assets[card.type].uploadedAsset),
//   ).length
//   const totalRequiredAssets = assetCards.filter((card) => card.required).length
//   const objectUrls = useRef<Set<string>>(new Set())

//   // Let the parent know which required assets have been fully confirmed by the backend.
//   useEffect(() => {
//     onRequiredAssetsChange?.({
//       coverImage: Boolean(assets.coverImage.uploadedAsset),
//       promotionalVideo: Boolean(assets.promotionalVideo.uploadedAsset),
//       audioPreview: Boolean(assets.audioPreview.uploadedAsset),
//     })
//   }, [assets, onRequiredAssetsChange])

//   // Release browser-created preview URLs when the component is removed.
//   useEffect(() => {
//     const urls = objectUrls.current

//     return () => {
//       urls.forEach((url) => URL.revokeObjectURL(url))
//       urls.clear()
//     }
//   }, [])
//   function createPreviewUrl(file: File): string {
//     const url = URL.createObjectURL(file)
//     objectUrls.current.add(url)
//     return url
//   }

//   function releasePreviewUrl(url: string | null) {
//     if (!url) return
//     URL.revokeObjectURL(url)
//     objectUrls.current.delete(url)
//   }

//   function handleFileSelection(
//     assetType: BookAssetType,
//     event: ChangeEvent<HTMLInputElement>,
//   ) {
//     const file = event.target.files?.[0]
//     event.target.value = ''

//     if (!file) return

//     if (assets[assetType].isUploading) return

//     if (assets[assetType].selectedPreviewUrl) {
//       releasePreviewUrl(assets[assetType].selectedPreviewUrl)
//     }

//     const previewUrl = createPreviewUrl(file)

//     setAssets((current) => ({
//       ...current,
//       [assetType]: {
//         ...current[assetType],
//         selectedFile: file,
//         selectedPreviewUrl: previewUrl,
//         progress: 0,
//         error: '',
//       },
//     }))
//   }

//   async function handleUpload(assetType: BookAssetType, kind: MediaKind) {
//     const currentAsset = assets[assetType]
//     const file = currentAsset.selectedFile

//     if (!file || currentAsset.isUploading) return

//     setAssets((current) => ({
//       ...current,
//       [assetType]: {
//         ...current[assetType],
//         isUploading: true,
//         progress: 0,
//         error: '',
//       },
//     }))

//     try {
//       // Audio and video duration must be sent during the completion request.
//       const durationSeconds = kind === 'image'
//         ? undefined
//         : await readMediaDuration(file, kind)

//       const result = await uploadBookAsset(
//         bookId,
//         assetType,
//         file,
//         durationSeconds,
//         (progress) => {
//           setAssets((current) => ({
//             ...current,
//             [assetType]: {
//               ...current[assetType],
//               progress,
//             },
//           }))
//         },
//       )

//       const selectedPreviewUrl = currentAsset.selectedPreviewUrl
//       const previewUrl = selectedPreviewUrl ?? createPreviewUrl(file)
//       const previousUploadedUrl = currentAsset.uploadedAsset?.previewUrl

//       if (previousUploadedUrl && previousUploadedUrl !== previewUrl) {
//         releasePreviewUrl(previousUploadedUrl)
//       }

//       setAssets((current) => ({
//         ...current,
//         [assetType]: {
//           selectedFile: null,
//           selectedPreviewUrl: null,
//           uploadedAsset: {
//             key: result.key,
//             fileName: file.name,
//             // Keep a local preview while this page remains open. The supplied
//             // backend routes do not include a book-details GET endpoint.
//             previewUrl,
//             ...(durationSeconds !== undefined ? { durationSeconds } : {}),
//           },
//           isUploading: false,
//           progress: 100,
//           error: '',
//         },
//       }))
//     } catch (error) {
//       setAssets((current) => ({
//         ...current,
//         [assetType]: {
//           ...current[assetType],
//           isUploading: false,
//           error: getApiErrorMessage(error),
//         },
//       }))
//     }
//   }

//   return (
//     <section className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-7">
//       <div className="mb-6">
//         <p className="text-sm font-medium text-accent">Step 2</p>
//         <h2 className="mt-1 text-xl font-semibold">Book media</h2>
//         <p className="mt-2 max-w-2xl text-sm text-secondary">
//           Add the public media assets readers will see on your book page. Each
//           file is uploaded directly to storage and then confirmed with Ascend.
//         </p>
//       </div>

//       <div className="mb-5 rounded-xl border border-border bg-background p-4" aria-live="polite">
//         <div className="flex flex-wrap items-center justify-between gap-2">
//           <p className="text-sm font-medium">Required assets uploaded</p>
//           <p className="text-sm font-semibold tabular-nums">
//             {completedRequiredAssets} of {totalRequiredAssets}
//           </p>
//         </div>
//         <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
//           <div
//             className="h-full rounded-full bg-accent transition-[width] duration-200"
//             style={{ width: `${(completedRequiredAssets / totalRequiredAssets) * 100}%` }}
//           />
//         </div>
//         <p className="mt-2 text-xs text-secondary">
//           Upload all required assets before submitting this book for verification.
//         </p>
//       </div>

//       <div className="space-y-5">
//         {assetCards.map((card) => {
//           const asset = assets[card.type]
//           const previewUrl = asset.selectedPreviewUrl ?? asset.uploadedAsset?.previewUrl
//           const isReplacement = Boolean(asset.uploadedAsset)
//           const Icon = card.kind === 'image'
//             ? ImageIcon
//             : card.kind === 'video'
//               ? Video
//               : AudioLines

//           return (
//             <div
//               key={card.type}
//               className="rounded-xl border border-border bg-background p-4 sm:p-5"
//             >
//               <div className="flex flex-wrap items-start justify-between gap-3">
//                 <div className="flex min-w-0 items-start gap-3">
//                   <div className="rounded-lg bg-surface p-2.5 text-accent">
//                     <Icon className="h-5 w-5" />
//                   </div>
//                   <div>
//                     <h3 className="font-semibold">{card.title}</h3>
//                     <p className="mt-1 text-sm text-secondary">{card.description}</p>
//                   </div>
//                 </div>

//                 <span
//                   className={card.required
//                     ? 'rounded-full bg-warning/10 px-3 py-1 text-xs font-medium text-warning'
//                     : 'rounded-full border border-border px-3 py-1 text-xs text-secondary'}
//                 >
//                   {card.required ? 'Required' : 'Optional'}
//                 </span>
//               </div>

//               {previewUrl && (
//                 <div className="mt-4 overflow-hidden rounded-lg border border-border bg-surface p-3">
//                   {card.kind === 'image' && (
//                     <img
//                       src={previewUrl}
//                       alt="Selected book cover preview"
//                       className="mx-auto max-h-64 max-w-full rounded-md object-contain"
//                     />
//                   )}
//                   {card.kind === 'video' && (
//                     <video src={previewUrl} controls className="max-h-72 w-full rounded-md" />
//                   )}
//                   {card.kind === 'audio' && (
//                     <audio src={previewUrl} controls className="w-full" />
//                   )}
//                 </div>
//               )}

//               <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
//                 <div className="min-w-0">
//                   {asset.selectedFile ? (
//                     <p className="break-all text-sm font-medium">
//                       Selected: {asset.selectedFile.name}
//                     </p>
//                   ) : asset.uploadedAsset ? (
//                     <p className="break-all text-sm font-medium text-success">
//                       <CheckCircle className="mr-1 inline h-4 w-4" />
//                       Uploaded: {asset.uploadedAsset.fileName}
//                     </p>
//                   ) : (
//                     <p className="text-sm text-secondary">No file uploaded yet.</p>
//                   )}

//                   {asset.uploadedAsset?.durationSeconds !== undefined && !asset.selectedFile && (
//                     <p className="mt-1 text-xs text-secondary">
//                       Duration: {asset.uploadedAsset.durationSeconds} seconds
//                     </p>
//                   )}
//                 </div>

//                 <div className="flex shrink-0 flex-wrap gap-2">
//                   <input
//                     id={`book-asset-${card.type}`}
//                     type="file"
//                     accept={card.accept}
//                     required={card.required}
//                     aria-required={card.required}
//                     disabled={asset.isUploading}
//                     onChange={(event) => handleFileSelection(card.type, event)}
//                     className="sr-only"
//                   />
//                   <label
//                     htmlFor={`book-asset-${card.type}`}
//                     className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium transition hover:bg-surface ${asset.isUploading ? 'pointer-events-none opacity-50' : ''}`}
//                   >
//                     <Upload className="h-4 w-4" />
//                     {asset.selectedFile ? 'Choose another' : isReplacement ? 'Replace file' : card.chooseLabel}
//                   </label>

//                   {asset.selectedFile && (
//                     <button
//                       type="button"
//                       onClick={() => void handleUpload(card.type, card.kind)}
//                       disabled={asset.isUploading}
//                       className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
//                     >
//                       {asset.isUploading ? (
//                         <>
//                           <RefreshCw className="h-4 w-4 animate-spin" />
//                           Uploading...
//                         </>
//                       ) : (
//                         <>
//                           <Upload className="h-4 w-4" />
//                           {isReplacement ? 'Upload replacement' : 'Upload file'}
//                         </>
//                       )}
//                     </button>
//                   )}
//                 </div>
//               </div>

//               {asset.isUploading && (
//                 <div className="mt-4" aria-live="polite">
//                   <div className="mb-1 flex justify-between text-xs text-secondary">
//                     <span>Uploading to storage...</span>
//                     <span>{asset.progress}%</span>
//                   </div>
//                   <div className="h-2 overflow-hidden rounded-full bg-border">
//                     <div
//                       className="h-full rounded-full bg-accent transition-[width] duration-200"
//                       style={{ width: `${asset.progress}%` }}
//                     />
//                   </div>
//                 </div>
//               )}

//               {asset.error && (
//                 <div role="alert" className="mt-3 flex items-start gap-2 text-sm text-error">
//                   <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
//                   <p>{asset.error}</p>
//                 </div>
//               )}

//               {asset.uploadedAsset && !asset.selectedFile && !asset.isUploading && !asset.error && (
//                 <p className="mt-3 text-xs text-success">
//                   This media has been saved to the book draft.
//                 </p>
//               )}

//               {asset.selectedFile && asset.uploadedAsset && (
//                 <p className="mt-3 text-xs text-secondary">
//                   The currently saved asset remains in place until this replacement upload succeeds.
//                 </p>
//               )}
//             </div>
//           )
//         })}
//       </div>

//       <p className="mt-5 text-xs text-secondary">
//         The cover image, promotional video and promotional audio preview are all
//         required before you can submit the book for verification. You can replace
//         an uploaded file while this draft is open.
//       </p>
//     </section>
//   )
// }