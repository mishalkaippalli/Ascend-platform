import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  AlertCircle,
  AudioLines,
  BookOpen,
  CheckCircle,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react'
import axios from 'axios'

import {
  createBookChapter,
  deleteBookChapter,
  getBookChapters,
  getBookChapterByNumber,
  updateBookChapter,
} from '../../../services/publisher/bookChapterService'
import { uploadChapterMedia } from '../../../services/publisher/chapterAssetService'

import type {
  BookChapterDetails,
  BookChapterMutationResult,
  BookChapterOverview,
  CreateBookChapterDTO,
} from '../../../types/bookChapter'
import type { ChapterMediaType } from '../../../types/chapterAsset'

const MAX_READING_CONTENT_SIZE = 4 * 1024 * 1024

interface ChapterCompletionStatus {
  total: number
  complete: number
  verificationFailed?: number
}

interface Props {
  bookId: string
  readOnly?: boolean
  onChapterCompletionChange?: (status: ChapterCompletionStatus) => void
}

interface ChapterMediaState {
  selectedFile: File | null
  previewUrl: string | null
  durationSeconds: number | null
  isReadingMetadata: boolean
  uploaded: boolean
  progress: number
  error: string
}

type ChapterMediaStates = Record<ChapterMediaType, ChapterMediaState>

interface PersistedChapterSnapshot {
  chapterNumber: number
  title: string
  summary: string
  readingContent: string
}

const initialChapterMediaState = (uploaded = false): ChapterMediaState => ({
  selectedFile: null,
  previewUrl: null,
  durationSeconds: null,
  isReadingMetadata: false,
  uploaded,
  progress: uploaded ? 100 : 0,
  error: '',
})

const initialChapterMediaStates = (
  existingMedia?: BookChapterDetails['media'],
): ChapterMediaStates => ({
  audio: {
    ...initialChapterMediaState(Boolean(existingMedia?.audio)),
    previewUrl: existingMedia?.audio?.url ?? null,
    durationSeconds: existingMedia?.audio?.durationSeconds ?? null,
  },

  video: {
    ...initialChapterMediaState(Boolean(existingMedia?.video)),
    previewUrl: existingMedia?.video?.url ?? null,
    durationSeconds: existingMedia?.video?.durationSeconds ?? null,
  },
})

function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message

    if (typeof message === 'string' && message.trim()) {
      return message
    }

    if (!error.response) {
      return 'Unable to connect to the server. Check your connection and try again.'
    }

    return 'Something went wrong. Please try again.'
  }

  if (error instanceof Error) {
    return error.message
  }

  return 'Something went wrong. Please try again.'
}

function getNextChapterNumber(chapters: BookChapterOverview[]): number {
  if (chapters.length === 0) return 1

  return Math.max(...chapters.map((chapter) => chapter.chapterNumber)) + 1
}

function sortChapters(chapters: BookChapterOverview[]): BookChapterOverview[] {
  return [...chapters].sort((a, b) => a.chapterNumber - b.chapterNumber)
}

interface ChapterCompletionSnapshot {
  completedChapterNumbers: number[]
  verificationFailedChapterNumbers: number[]
}

function isChapterComplete(chapter: BookChapterDetails): boolean {
  const audio = chapter.media?.audio
  const video = chapter.media?.video

  const hasAudio = Boolean(
    audio?.url &&
      Number.isFinite(audio.durationSeconds) &&
      audio.durationSeconds > 0,
  )
  const hasVideo = Boolean(
    video?.url &&
      Number.isFinite(video.durationSeconds) &&
      video.durationSeconds > 0,
  )

  return Boolean(
    chapter.title.trim() &&
      chapter.readingContent.trim() &&
      hasAudio &&
      hasVideo,
  )
}

// Verify existing chapters with a small concurrency limit instead of firing
// one request per chapter all at once. This restores accurate completion state
// when a publisher reopens a saved draft or rejected book.
async function getChapterCompletionSnapshot(
  bookId: string,
  chapters: BookChapterOverview[],
): Promise<ChapterCompletionSnapshot> {
  const results: Array<{
    chapterNumber: number
    complete: boolean
    verified: boolean
  } | null> = new Array(chapters.length).fill(null)

  let nextIndex = 0
  const concurrency = Math.min(5, chapters.length)

  async function worker() {
    while (nextIndex < chapters.length) {
      const currentIndex = nextIndex
      nextIndex += 1

      const chapter = chapters[currentIndex]

      try {
        const details = await getBookChapterByNumber(bookId, chapter.chapterNumber)
        results[currentIndex] = {
          chapterNumber: chapter.chapterNumber,
          complete: isChapterComplete(details),
          verified: true,
        }
      } catch {
        results[currentIndex] = {
          chapterNumber: chapter.chapterNumber,
          complete: false,
          verified: false,
        }
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()))

  return {
    completedChapterNumbers: results.flatMap((result) =>
      result?.verified && result.complete ? [result.chapterNumber] : [],
    ),
    verificationFailedChapterNumbers: results.flatMap((result) =>
      result && !result.verified ? [result.chapterNumber] : [],
    ),
  }
}

function toChapterOverview(
  chapter: BookChapterMutationResult,
): BookChapterOverview {
  return {
    id: chapter._id,
    chapterNumber: chapter.chapterNumber,
    title: chapter.title,
    ...(chapter.summary !== undefined
      ? { summary: chapter.summary }
      : {}),
  }
}

function isValidMediaFile(file: File, mediaType: ChapterMediaType): boolean {
  if (mediaType === 'audio') {
    return file.type
      ? file.type === 'audio/mpeg'
      : /\.mp3$/i.test(file.name)
  }

  return file.type
    ? file.type === 'video/mp4'
    : /\.mp4$/i.test(file.name)
}

function readMediaDuration(
  file: File,
  mediaType: ChapterMediaType,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const temporaryUrl = URL.createObjectURL(file)
    const element: HTMLMediaElement = mediaType === 'audio'
      ? document.createElement('audio')
      : document.createElement('video')

    element.preload = 'metadata'

    const cleanup = () => {
      URL.revokeObjectURL(temporaryUrl)
      element.removeAttribute('src')
      element.load()
      element.onloadedmetadata = null
      element.onerror = null
    }

    element.onloadedmetadata = () => {
      const duration = element.duration
      cleanup()

      if (!Number.isFinite(duration) || duration <= 0) {
        reject(new Error('Could not read a valid duration from this media file.'))
        return
      }

      resolve(Math.ceil(duration))
    }

    element.onerror = () => {
      cleanup()
      reject(new Error('The selected media file could not be read. Please choose another file.'))
    }

    element.src = temporaryUrl
  })
}

export default function BookChapterManagement({
  bookId,
  readOnly = false,
  onChapterCompletionChange,
}: Props) {
  const [chapters, setChapters] = useState<BookChapterOverview[]>([])
  const [isLoadingChapters, setIsLoadingChapters] = useState(true)

  // Chapter form fields.
  const [chapterNumber, setChapterNumber] = useState('1')
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [readingContent, setReadingContent] = useState('')

  // Audio and video are both required for every chapter.
  const [media, setMedia] = useState<ChapterMediaStates>(initialChapterMediaStates)
  const objectUrls = useRef<Set<string>>(new Set())
  const chapterFormRef = useRef<HTMLFormElement | null>(null)
  const [completedChapterNumbers, setCompletedChapterNumbers] = useState<number[]>([])
  const [verificationFailedChapterNumbers, setVerificationFailedChapterNumbers] =
    useState<number[]>([])

  const [isDeletingChapter, setIsDeletingChapter] = useState(false)

  // A chapter can be persisted before its S3 uploads finish. This snapshot
  // prevents a retry from creating a duplicate chapter.
  const [persistedChapter, setPersistedChapter] =
    useState<PersistedChapterSnapshot | null>(null)
  const hasPendingChapterSave = persistedChapter !== null

  const [editingChapterNumber, setEditingChapterNumber] =
    useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isLoadingChapterNumber, setIsLoadingChapterNumber] =
    useState<number | null>(null)
  const [pageError, setPageError] = useState('')
  const [formError, setFormError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    let isActive = true

    async function loadChapters() {
      try {
        const result = await getBookChapters(bookId)
        const sortedChapters = sortChapters(result)

        if (!isActive) return

        // Show the chapter list immediately; detailed completion verification
        // continues in parallel so the rest of the page remains responsive.
        setChapters(sortedChapters)
        setChapterNumber(String(getNextChapterNumber(sortedChapters)))
        setPageError('')

        if (sortedChapters.length === 0) {
          setCompletedChapterNumbers([])
          setVerificationFailedChapterNumbers([])
          onChapterCompletionChange?.({
            total: 0,
            complete: 0,
            verificationFailed: 0,
          })
          return
        }

        // Read-only books do not need completion verification because the
        // submission checklist is only available to editable books.
        if (readOnly) {
          setCompletedChapterNumbers([])
          setVerificationFailedChapterNumbers([])
          onChapterCompletionChange?.({
            total: sortedChapters.length,
            complete: 0,
            verificationFailed: 0,
          })
          return
        }

        const snapshot = await getChapterCompletionSnapshot(bookId, sortedChapters)

        if (isActive) {
          setCompletedChapterNumbers(snapshot.completedChapterNumbers)
          setVerificationFailedChapterNumbers(snapshot.verificationFailedChapterNumbers)
          onChapterCompletionChange?.({
            total: sortedChapters.length,
            complete: snapshot.completedChapterNumbers.length,
            verificationFailed: snapshot.verificationFailedChapterNumbers.length,
          })

          if (snapshot.verificationFailedChapterNumbers.length > 0) {
            setPageError(
              `Unable to verify ${snapshot.verificationFailedChapterNumbers.length} chapter(s). Refresh the page or open those chapters to check their saved content and media.`,
            )
          }
        }
      } catch (error) {
        if (isActive) {
          setPageError(getApiErrorMessage(error))
          setCompletedChapterNumbers([])
          setVerificationFailedChapterNumbers([])
          onChapterCompletionChange?.({
            total: 0,
            complete: 0,
            verificationFailed: 0,
          })
        }
      } finally {
        if (isActive) setIsLoadingChapters(false)
      }
    }

    void loadChapters()

    return () => {
      isActive = false
    }
  }, [bookId, readOnly, onChapterCompletionChange])

// Revoke local preview URLs when this component is removed.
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
    if (!url || !objectUrls.current.has(url)) return

    URL.revokeObjectURL(url)
    objectUrls.current.delete(url)
  }

  function resetChapterForm(nextNumber = String(getNextChapterNumber(chapters))) {
    releasePreviewUrl(media.audio.previewUrl)
    releasePreviewUrl(media.video.previewUrl)

    setEditingChapterNumber(null)
    setPersistedChapter(null)
    setTitle('')
    setSummary('')
    setReadingContent('')
    setChapterNumber(nextNumber)
    setMedia(initialChapterMediaStates())
    setFormError('')
    setSuccessMessage('')
  }

  function handleCreateAnotherChapter() {
    if (isSaving || isDeletingChapter || isLoadingChapters || isLoadingChapterNumber !== null || editingChapterNumber !== null || hasPendingChapterSave) return

    resetChapterForm()
    chapterFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function handleMediaSelection(
    mediaType: ChapterMediaType,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file || isSaving || isDeletingChapter) return

    if (!isValidMediaFile(file, mediaType)) {
      setMedia((current) => ({
        ...current,
        [mediaType]: {
          ...current[mediaType],
          error: mediaType === 'audio'
            ? 'Choose an MP3 audio file.'
            : 'Choose an MP4 video file.',
        },
      }))
      return
    }

    releasePreviewUrl(media[mediaType].previewUrl)
    const previewUrl = createPreviewUrl(file)

    setMedia((current) => ({
      ...current,
      [mediaType]: {
        selectedFile: file,
        previewUrl,
        durationSeconds: null,
        isReadingMetadata: true,
        uploaded: false,
        progress: 0,
        error: '',
      },
    }))

    try {
      const durationSeconds = await readMediaDuration(file, mediaType)

      setMedia((current) => {
        // Ignore stale metadata results if the publisher selected another file.
        if (current[mediaType].selectedFile !== file) return current

        return {
          ...current,
          [mediaType]: {
            ...current[mediaType],
            durationSeconds,
            isReadingMetadata: false,
            error: '',
          },
        }
      })
    } catch (error) {
      setMedia((current) => {
        if (current[mediaType].selectedFile !== file) return current

        return {
          ...current,
          [mediaType]: {
            ...current[mediaType],
            durationSeconds: null,
            isReadingMetadata: false,
            error: getApiErrorMessage(error),
          },
        }
      })
    }
  }

  async function handleEditChapter(chapterNo: number) {
    if (isDeletingChapter) return

    setPageError('')
    setFormError('')
    setSuccessMessage('')
    setIsLoadingChapterNumber(chapterNo)

    try {
      const chapter = await getBookChapterByNumber(bookId, chapterNo)

      setEditingChapterNumber(chapter.chapterNumber)
      setPersistedChapter(null)
      setChapterNumber(String(chapter.chapterNumber))
      setTitle(chapter.title)
      setSummary(chapter.summary ?? '')
      setReadingContent(chapter.readingContent)
      setMedia(initialChapterMediaStates(chapter.media))
    } catch (error) {
      setPageError(getApiErrorMessage(error))
    } finally {
      setIsLoadingChapterNumber(null)
    }
  }

  async function handleDeleteChapter() {
    if (
      editingChapterNumber === null ||
      isSaving ||
      isDeletingChapter ||
      isLoadingChapterNumber !== null ||
      hasPendingChapterSave
    ) {
      return
    }

    const chapterToDelete = editingChapterNumber

    // Delete immediately without showing the browser's confirmation popup.
    setIsDeletingChapter(true)
    setPageError('')
    setFormError('')
    setSuccessMessage('')

    try {
      // The backend deletes the chapter and its associated S3 media.
      await deleteBookChapter(bookId, chapterToDelete)

      // Update the list and submission checklist only after the API succeeds.
      const updatedChapterList = chapters.filter(
        (chapter) => chapter.chapterNumber !== chapterToDelete,
      )
      const updatedCompletedChapterNumbers = completedChapterNumbers.filter(
        (chapterNumber) => chapterNumber !== chapterToDelete,
      )
      const updatedVerificationFailedChapterNumbers =
        verificationFailedChapterNumbers.filter(
          (chapterNumber) => chapterNumber !== chapterToDelete,
        )

      setChapters(updatedChapterList)
      setCompletedChapterNumbers(updatedCompletedChapterNumbers)
      setVerificationFailedChapterNumbers(updatedVerificationFailedChapterNumbers)
      onChapterCompletionChange?.({
        total: updatedChapterList.length,
        complete: updatedCompletedChapterNumbers.length,
        verificationFailed: updatedVerificationFailedChapterNumbers.length,
      })

      // Clear the deleted chapter's form and media previews.
      resetChapterForm(String(getNextChapterNumber(updatedChapterList)))
      setSuccessMessage(`Chapter ${chapterToDelete} was deleted successfully.`)
    } catch (error) {
      setFormError(getApiErrorMessage(error))
    } finally {
      setIsDeletingChapter(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSaving || isDeletingChapter || isLoadingChapterNumber !== null) return

    setPageError('')
    setFormError('')
    setSuccessMessage('')

    const trimmedTitle = title.trim()
    const trimmedSummary = summary.trim()
    const parsedChapterNumber = Number(chapterNumber)

    if (
      editingChapterNumber === null &&
      persistedChapter === null &&
      (!Number.isSafeInteger(parsedChapterNumber) || parsedChapterNumber < 1)
    ) {
      setFormError('Enter a valid positive chapter number.')
      return
    }

    if (!trimmedTitle) {
      setFormError('Chapter title is required.')
      return
    }

    if (trimmedTitle.length > 200) {
      setFormError('Chapter title cannot exceed 200 characters.')
      return
    }

    if (trimmedSummary.length > 1000) {
      setFormError('Chapter summary cannot exceed 1,000 characters.')
      return
    }

    if (!readingContent.trim()) {
      setFormError('Chapter reading content is required.')
      return
    }

    const contentSize = new TextEncoder().encode(readingContent).length

    if (contentSize > MAX_READING_CONTENT_SIZE) {
      setFormError('Reading content cannot exceed 4 MiB.')
      return
    }

    for (const mediaType of ['audio', 'video'] as const) {
      const selectedMedia = media[mediaType]

      if (!selectedMedia.uploaded && !selectedMedia.selectedFile) {
        setFormError(
          mediaType === 'audio'
            ? 'Chapter audio is required. Choose an MP3 file.'
            : 'Chapter video is required. Choose an MP4 file.',
        )
        return
      }

      if (
        !selectedMedia.uploaded &&
        (selectedMedia.isReadingMetadata || !selectedMedia.durationSeconds)
      ) {
        setFormError(
          `Wait until the ${mediaType} file metadata has been read successfully before saving.`,
        )
        return
      }
    }

    setIsSaving(true)

    try {
      const snapshotBase = {
        title: trimmedTitle,
        summary: trimmedSummary,
        readingContent,
      }

      let targetChapterNumber: number
      let updatedChapterList = chapters

      if (persistedChapter) {
        // The chapter text was already saved during an earlier attempt.
        // Update it only if the publisher changed the text before retrying media.
        targetChapterNumber = persistedChapter.chapterNumber

        const textHasChanged =
          persistedChapter.title !== snapshotBase.title ||
          persistedChapter.summary !== snapshotBase.summary ||
          persistedChapter.readingContent !== snapshotBase.readingContent

        if (textHasChanged) {
          const updatedChapter = await updateBookChapter(
            bookId,
            targetChapterNumber,
            {
              title: trimmedTitle,
              summary: trimmedSummary,
              readingContent,
            },
          )

          updatedChapterList = sortChapters([
            ...chapters.filter(
              (chapter) => chapter.chapterNumber !== targetChapterNumber,
            ),
            toChapterOverview(updatedChapter),
          ])
          setChapters(updatedChapterList)
        }
      } else if (editingChapterNumber !== null) {
        // Existing chapter: save text first, then upload any replacement/missing media.
        const updatedChapter = await updateBookChapter(
          bookId,
          editingChapterNumber,
          {
            title: trimmedTitle,
            summary: trimmedSummary,
            readingContent,
          },
        )

        targetChapterNumber = updatedChapter.chapterNumber
        updatedChapterList = sortChapters([
          ...chapters.filter(
            (chapter) => chapter.chapterNumber !== targetChapterNumber,
          ),
          toChapterOverview(updatedChapter),
        ])
        setChapters(updatedChapterList)
      } else {
        // New chapter: the media endpoints require a chapter number that exists.
        const payload: CreateBookChapterDTO = {
          chapterNumber: parsedChapterNumber,
          title: trimmedTitle,
          readingContent,
          ...(trimmedSummary ? { summary: trimmedSummary } : {}),
        }

        const createdChapter = await createBookChapter(bookId, payload)
        targetChapterNumber = createdChapter.chapterNumber
        updatedChapterList = sortChapters([
          ...chapters,
          toChapterOverview(createdChapter),
        ])
        setChapters(updatedChapterList)

        // Count the saved chapter while its media is still uploading.
        onChapterCompletionChange?.({
          total: updatedChapterList.length,
          complete: completedChapterNumbers.length,
          verificationFailed: verificationFailedChapterNumbers.length,
        })
      }

      // Store this before uploading. If either upload fails, the next click
      // retries only the missing media rather than creating a duplicate chapter.
      const nextPersistedSnapshot: PersistedChapterSnapshot = {
        chapterNumber: targetChapterNumber,
        ...snapshotBase,
      }
      setPersistedChapter(nextPersistedSnapshot)

      // Upload serially: each file uses its own presigned URL and completion call.
      for (const mediaType of ['audio', 'video'] as const) {
        const selectedMedia = media[mediaType]

        if (selectedMedia.uploaded) continue

        if (!selectedMedia.selectedFile || !selectedMedia.durationSeconds) {
          throw new Error(`The ${mediaType} file is not ready to upload.`)
        }

        await uploadChapterMedia(
          bookId,
          targetChapterNumber,
          mediaType,
          selectedMedia.selectedFile,
          selectedMedia.durationSeconds,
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

        setMedia((current) => ({
          ...current,
          [mediaType]: {
            ...current[mediaType],
            uploaded: true,
            progress: 100,
            error: '',
          },
        }))
      }

      const nextCompletedChapterNumbers = Array.from(
        new Set([...completedChapterNumbers, targetChapterNumber]),
      )
      const nextVerificationFailedChapterNumbers =
        verificationFailedChapterNumbers.filter(
          (chapterNo) => chapterNo !== targetChapterNumber,
        )

      setCompletedChapterNumbers(nextCompletedChapterNumbers)
      setVerificationFailedChapterNumbers(nextVerificationFailedChapterNumbers)
      onChapterCompletionChange?.({
        total: updatedChapterList.length,
        complete: nextCompletedChapterNumbers.length,
        verificationFailed: nextVerificationFailedChapterNumbers.length,
      })

      const nextNumber = String(getNextChapterNumber(updatedChapterList))
      resetChapterForm(nextNumber)
      setSuccessMessage(
        `Chapter ${targetChapterNumber}, including its audio and video, was saved successfully.`,
      )
    } catch (error) {
      setFormError(getApiErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const readingContentBytes = new TextEncoder().encode(readingContent).length

  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-7">
      <div className="mb-6">
        <p className="text-sm font-medium text-accent">Step 3</p>
        <h2 className="mt-1 text-xl font-semibold">Chapter management</h2>
        <p className="mt-2 max-w-2xl text-sm text-secondary">
          {readOnly
            ? 'Review the chapters currently saved with this book.'
            : 'Add or edit chapter text, MP3 audio and MP4 video. All three are required before a chapter is marked as saved.'}
        </p>
      </div>

      {pageError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2 rounded-xl border border-error/20 bg-error/10 p-4 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{pageError}</p>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2 rounded-xl border border-success/20 bg-success/10 p-4 text-sm text-success"
        >
          <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{successMessage}</p>
        </div>
      )}

      {!readOnly && (
        <form
        ref={chapterFormRef}
        onSubmit={handleSubmit}
        noValidate
        className="scroll-mt-6 space-y-6 rounded-xl border border-border bg-background p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold">
            {editingChapterNumber !== null
              ? `Edit chapter ${editingChapterNumber}`
              : hasPendingChapterSave
                ? `Finish saving chapter ${persistedChapter?.chapterNumber}`
                : 'Add a new chapter'}
          </h3>

          {editingChapterNumber !== null && !hasPendingChapterSave && (
            <button
              type="button"
              onClick={() => resetChapterForm()}
              disabled={isSaving || isDeletingChapter}
              className="inline-flex items-center gap-1 text-sm text-secondary hover:text-primary disabled:opacity-50"
            >
              <X className="h-4 w-4" />
              Cancel editing
            </button>
          )}
        </div>

        {hasPendingChapterSave && (
          <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm">
            The chapter text has been saved. One or more media uploads still need
            to finish. Select a replacement file if necessary, then click the
            button below to retry. The chapter will not be created again.
          </div>
        )}

        <div className="max-w-xs">
          <label htmlFor="chapterNumber" className="mb-2 block text-sm font-medium">
            Chapter number
          </label>
          <input
            id="chapterNumber"
            type="number"
            min="1"
            step="1"
            value={chapterNumber}
            onChange={(event) => setChapterNumber(event.target.value)}
            disabled={
              editingChapterNumber !== null || hasPendingChapterSave || isSaving
            }
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 outline-none focus:border-accent disabled:opacity-60"
          />
          {editingChapterNumber !== null && (
            <p className="mt-1 text-xs text-secondary">
              The chapter number cannot be changed while editing.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="chapterTitle" className="mb-2 block text-sm font-medium">
            Chapter title
          </label>
          <input
            id="chapterTitle"
            type="text"
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Enter chapter title"
            disabled={isSaving || isDeletingChapter}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 outline-none focus:border-accent disabled:opacity-60"
          />
        </div>

        <div>
          <label htmlFor="chapterSummary" className="mb-2 block text-sm font-medium">
            Chapter summary
            <span className="ml-2 text-xs font-normal text-secondary">Optional</span>
          </label>
          <textarea
            id="chapterSummary"
            rows={3}
            maxLength={1000}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            placeholder="Briefly describe this chapter"
            disabled={isSaving || isDeletingChapter}
            className="w-full resize-y rounded-lg border border-border bg-surface px-3 py-2.5 outline-none focus:border-accent disabled:opacity-60"
          />
          <p className="mt-1 text-right text-xs text-secondary">
            {summary.length}/1000
          </p>
        </div>

        <div>
          <label htmlFor="readingContent" className="mb-2 block text-sm font-medium">
            Reading content
          </label>
          <textarea
            id="readingContent"
            rows={12}
            value={readingContent}
            onChange={(event) => setReadingContent(event.target.value)}
            placeholder="Write or paste your chapter content here..."
            disabled={isSaving || isDeletingChapter}
            className="w-full resize-y rounded-lg border border-border bg-surface px-3 py-3 leading-7 outline-none focus:border-accent disabled:opacity-60"
          />
          <p
            className={`mt-1 text-right text-xs ${
              readingContentBytes > MAX_READING_CONTENT_SIZE
                ? 'text-error'
                : 'text-secondary'
            }`}
          >
            {readingContentBytes.toLocaleString()} / 4,194,304 bytes
          </p>
        </div>

        <div className="border-t border-border pt-5">
          <div className="mb-4">
            <h4 className="font-semibold">Chapter media</h4>
            <p className="mt-1 text-sm text-secondary">
              Both formats are required. Audio must be MP3 and video must be MP4.
              These chapter files are stored privately.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {(['audio', 'video'] as const).map((mediaType) => {
              const selectedMedia = media[mediaType]
              const isAudio = mediaType === 'audio'
              const MediaIcon = isAudio ? AudioLines : Video
              const inputId = isAudio ? 'chapterAudio' : 'chapterVideo'

              return (
                <div
                  key={mediaType}
                  className="min-w-0 rounded-xl border border-border bg-surface p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="rounded-lg bg-background p-2.5 text-accent">
                        <MediaIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <h5 className="font-semibold">
                          {isAudio ? 'Chapter audio' : 'Chapter video'}
                        </h5>
                        <p className="mt-1 text-xs text-secondary">
                          {isAudio ? 'MP3 audio file' : 'MP4 video file'}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-warning/10 px-3 py-1 text-xs font-medium text-warning">
                      Required
                    </span>
                  </div>

                  {selectedMedia.previewUrl && (
                    <div className="mt-4 overflow-hidden rounded-lg border border-border bg-background p-2">
                      {isAudio ? (
                        <audio
                          src={selectedMedia.previewUrl}
                          controls
                          className="w-full"
                        />
                      ) : (
                        <video
                          src={selectedMedia.previewUrl}
                          controls
                          className="max-h-64 w-full rounded-md"
                        />
                      )}
                    </div>
                  )}

                  <div className="mt-4">
                    <label
                      htmlFor={inputId}
                      className="mb-2 block text-sm font-medium"
                    >
                      {isAudio ? 'Choose audio file' : 'Choose video file'}
                    </label>
                    <input
                      id={inputId}
                      type="file"
                      accept={isAudio ? '.mp3,audio/mpeg' : '.mp4,video/mp4'}
                      onChange={(event) => void handleMediaSelection(mediaType, event)}
                      disabled={isSaving || isDeletingChapter}
                      className="block w-full text-sm text-secondary file:mr-3 file:rounded-lg file:border-0 file:bg-background file:px-3 file:py-2 file:font-medium file:text-primary hover:file:opacity-80 disabled:opacity-50"
                    />
                  </div>

                  <div className="mt-3 min-h-10 text-sm">
                    {selectedMedia.selectedFile ? (
                      <p className="break-all font-medium">
                        {selectedMedia.selectedFile.name}
                      </p>
                    ) : selectedMedia.uploaded ? (
                      <p className="flex items-center gap-1.5 text-success">
                        <CheckCircle className="h-4 w-4" />
                        Already uploaded for this chapter
                      </p>
                    ) : (
                      <p className="text-secondary">No file selected yet.</p>
                    )}

                    {selectedMedia.isReadingMetadata && (
                      <p className="mt-1 text-xs text-secondary">
                        Reading media duration...
                      </p>
                    )}
                    {selectedMedia.durationSeconds !== null && (
                      <p className="mt-1 text-xs text-secondary">
                        Duration: {selectedMedia.durationSeconds} seconds
                      </p>
                    )}
                    {selectedMedia.uploaded && selectedMedia.selectedFile && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-success">
                        <CheckCircle className="h-3.5 w-3.5" />
                        Upload completed
                      </p>
                    )}
                    {selectedMedia.error && (
                      <p role="alert" className="mt-1 text-xs text-error">
                        {selectedMedia.error}
                      </p>
                    )}
                  </div>

                  {isSaving && selectedMedia.progress > 0 && selectedMedia.progress < 100 && (
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-xs text-secondary">
                        <span>Uploading {mediaType}...</span>
                        <span>{selectedMedia.progress}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-background">
                        <div
                          className="h-full rounded-full bg-accent transition-all"
                          style={{ width: `${selectedMedia.progress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {formError && (
          <div role="alert" className="flex items-start gap-2 text-sm text-error">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{formError}</p>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          {editingChapterNumber !== null && !hasPendingChapterSave && (
            <>
              <button
                type="button"
                onClick={() => resetChapterForm()}
                disabled={isSaving || isDeletingChapter}
                className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-surface disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleDeleteChapter()}
                disabled={isSaving || isDeletingChapter}
                className="inline-flex items-center gap-2 rounded-lg border border-error/30 px-4 py-2.5 text-sm font-medium text-error transition hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isDeletingChapter ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                {isDeletingChapter ? 'Deleting chapter...' : 'Delete chapter'}
              </button>
            </>
          )}

          <button
            type="submit"
            disabled={isSaving || isDeletingChapter || isLoadingChapters || isLoadingChapterNumber !== null}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Saving chapter and media...
              </>
            ) : hasPendingChapterSave ? (
              <>
                <Upload className="h-4 w-4" />
                Retry remaining uploads
              </>
            ) : editingChapterNumber !== null ? (
              <>
                <CheckCircle className="h-4 w-4" />
                Save changes & media
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Save chapter & media
              </>
            )}
          </button>
        </div>
      </form>
      )}

      <div className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold">Your chapters ({chapters.length})</h3>
          {!readOnly && (
            <button
            type="button"
            onClick={handleCreateAnotherChapter}
            disabled={
              isSaving ||
              isDeletingChapter ||
              isLoadingChapters ||
              isLoadingChapterNumber !== null ||
              editingChapterNumber !== null ||
              hasPendingChapterSave
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {chapters.length === 0 ? 'Create first chapter' : 'Create another chapter'}
          </button>
          )}
        </div>

        {isLoadingChapters ? (
          <div className="flex items-center gap-2 py-6 text-sm text-secondary">
            <RefreshCw className="h-4 w-4 animate-spin" />
            Loading chapters...
          </div>
        ) : chapters.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border py-8 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-secondary" />
            <p className="mt-3 font-medium">No chapters added yet</p>
            <p className="mt-1 text-sm text-secondary">
              {readOnly
                ? 'This book does not contain any chapters.'
                : 'Create your first chapter using the form above.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {chapters.map((chapter) => (
              <div
                key={chapter.id}
                className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-accent">
                    Chapter {chapter.chapterNumber}
                  </p>
                  <h4 className="mt-1 font-semibold">{chapter.title}</h4>
                  {chapter.summary && (
                    <p className="mt-1 text-sm text-secondary">{chapter.summary}</p>
                  )}
                </div>

                {!readOnly && (
                  <button
                  type="button"
                  onClick={() => void handleEditChapter(chapter.chapterNumber)}
                  disabled={
                    isSaving ||
                    isDeletingChapter ||
                    isLoadingChapterNumber !== null ||
                    hasPendingChapterSave
                  }
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isLoadingChapterNumber === chapter.chapterNumber ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Pencil className="h-4 w-4" />
                  )}
                  Edit chapter
                </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {!readOnly && (
        <p className="mt-5 text-xs text-secondary">
          Each chapter requires reading content, audio and video. Saving chapter
          text also marks the book's AI chatbot indexing status as pending.
        </p>
      )}
    </section>
  )
}
