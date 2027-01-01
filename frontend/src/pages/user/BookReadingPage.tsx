import { isAxiosError } from 'axios'
import { ArrowLeft, Check, ChevronDown, ChevronLeft, ChevronRight, List } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import BookReadingContent from '../../components/books/BookReadingContent'
import BookReviewSection from '../../components/books/BookReviewSection'
import ChapterFormatSwitcher, { type ChapterFormat } from '../../components/books/ChapterFormatSwitcher'
import { PublishedBookCover } from '../../components/books/PublishedBookCover'
import { useReadingProgress } from '../../hooks/useReadingProgress'
import {
  getPurchasedBookChapter,
  getPurchasedBookOverview,
} from '../../services/user/purchasedBookService'
import { saveLastOpenedChapter } from '../../services/user/readingProgressService'
import type { BookChapterDetails } from '../../types/bookChapter'
import type { PurchasedBookOverview } from '../../types/purchasedBook'

type ReadingRequest<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; statusCode: number | undefined }

const navigationClass = 'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium hover:border-accent focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors'
const formatOrder: ChapterFormat[] = ['text', 'audio', 'video']

function ReadingError({ message, statusCode, onRetry }: {
  message: string
  statusCode: number | undefined
  onRetry: () => void
}) {
  const unavailable = statusCode === 403 || statusCode === 404

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-5">
      <p role="alert" className="text-sm text-error">
        {statusCode === 403 ? 'You do not have access to this book.' : message}
      </p>
      {!unavailable && (
        <button type="button" className={navigationClass} onClick={onRetry}>Try again</button>
      )}
    </div>
  )
}

function ReadingChapter({ bookId, chapterNumber, preferredFormat, setPreferredFormat, completionAction }: {
  bookId: string
  chapterNumber: number
  preferredFormat: ChapterFormat
  setPreferredFormat: (format: ChapterFormat) => void
  completionAction: ReactNode
}) {
  const [chapterRequest, setChapterRequest] = useState<ReadingRequest<BookChapterDetails>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getPurchasedBookChapter(bookId, chapterNumber, controller.signal)
      .then((chapter) => {
        if (controller.signal.aborted) return

        setChapterRequest({ status: 'ready', data: chapter })
        // A failed background save should not interrupt the chapter.
        void saveLastOpenedChapter(bookId, chapterNumber, controller.signal).catch(() => {})
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setChapterRequest({ status: 'error', statusCode: isAxiosError(error) ? error.response?.status : undefined })
        }
      })

    return () => controller.abort()
  }, [bookId, chapterNumber, attempt])

  function reloadChapter() {
    setChapterRequest({ status: 'loading' })
    setAttempt((current) => current + 1)
  }

  if (chapterRequest.status === 'loading') {
    return <p role="status" className="rounded-2xl border border-border bg-surface p-5 text-sm text-secondary">Loading chapter…</p>
  }

  if (chapterRequest.status === 'error') {
    return <ReadingError message="Could not load this chapter." statusCode={chapterRequest.statusCode} onRetry={reloadChapter} />
  }

  const chapter = chapterRequest.data
  const availableFormats = {
    text: chapter.readingContent.trim().length > 0,
    audio: chapter.media.audio !== null,
    video: chapter.media.video !== null,
  }
  const activeFormat = availableFormats[preferredFormat]
    ? preferredFormat
    : formatOrder.find((format) => availableFormats[format])

  if (!activeFormat) {
    return <p role="status" className="rounded-2xl border border-border bg-surface p-5 text-sm text-secondary">This chapter has no available content.</p>
  }

  return (
    <div className="space-y-5">
      <ChapterFormatSwitcher formats={availableFormats} selected={activeFormat} onChange={setPreferredFormat} />
      <BookReadingContent
        chapter={chapter}
        format={activeFormat}
        onRetryMedia={reloadChapter}
        completionAction={completionAction}
      />
      {activeFormat !== 'text' && completionAction}
    </div>
  )
}

function BookReader({ book }: { book: PurchasedBookOverview }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [preferredFormat, setPreferredFormat] = useState<ChapterFormat>('text')
  const {
    state: progressState,
    savingChapterNumber,
    failedChapterNumber,
    retryLoad,
    completeChapter,
    uncompleteChapter,
  } = useReadingProgress(book.bookId)
  const mobileMenu = useRef<HTMLDetailsElement>(null)
  const chapterHeading = useRef<HTMLHeadingElement>(null)
  const requestedNumber = Number(searchParams.get('chapter'))
  const requestedIndex = book.chapters.findIndex(({ chapterNumber }) => chapterNumber === requestedNumber)
  const progress = progressState.status === 'ready' ? progressState.progress : null
  const savedIndex = book.chapters.findIndex(({ chapterNumber }) => chapterNumber === progress?.lastOpenedChapterNumber)
  const chapterIndex = requestedIndex >= 0 ? requestedIndex : Math.max(0, savedIndex)
  const activeChapter = book.chapters[chapterIndex]
  const waitingForResume = requestedIndex < 0 && progressState.status === 'loading'

  useEffect(() => {
    if (requestedIndex >= 0 || waitingForResume || !activeChapter) return

    setSearchParams((previous) => {
      const params = new URLSearchParams(previous)
      params.set('chapter', String(activeChapter.chapterNumber))
      return params
    }, { replace: true })
  }, [activeChapter, requestedIndex, setSearchParams, waitingForResume])

  if (!activeChapter) {
    return <p className="rounded-2xl border border-border bg-surface p-5 text-sm text-secondary">This book has no chapters yet.</p>
  }

  if (waitingForResume) {
    return <p role="status" className="text-sm text-secondary">Finding your last chapter…</p>
  }

  const previous = book.chapters[chapterIndex - 1]
  const next = book.chapters[chapterIndex + 1]
  const completedChapters = new Set(progress?.completedChapterNumbers)
  const isChapterComplete = completedChapters.has(activeChapter.chapterNumber)
  const isSavingChapter = savingChapterNumber === activeChapter.chapterNumber
  const failedToSaveChapter = failedChapterNumber === activeChapter.chapterNumber
  const completionLabel = isChapterComplete ? 'unread' : 'read'
  const saveChapterCompletion = isChapterComplete ? uncompleteChapter : completeChapter

  function goToChapter() {
    mobileMenu.current?.removeAttribute('open')
    chapterHeading.current?.scrollIntoView({ block: 'start' })
    chapterHeading.current?.focus({ preventScroll: true })
  }

  const chapterLinks = (
    <ol className="space-y-1">
      {book.chapters.map(({ chapterNumber, title }) => (
        <li key={chapterNumber}>
          <Link
            to={`?chapter=${chapterNumber}`}
            aria-current={chapterNumber === activeChapter.chapterNumber ? 'page' : undefined}
            onClick={goToChapter}
            className="flex min-h-11 items-start gap-3 rounded-lg px-3 py-2.5 text-sm text-secondary hover:bg-background hover:text-primary focus-visible:ring-2 focus-visible:ring-accent aria-[current=page]:bg-accent-soft aria-[current=page]:font-semibold aria-[current=page]:text-primary motion-safe:transition-colors"
          >
            <span className="shrink-0 tabular-nums">{chapterNumber}</span>
            <span className="min-w-0 flex-1 wrap-break-word">{title}</span>
            {completedChapters.has(chapterNumber) && (
              <>
                <Check aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-accent" />
                <span className="sr-only">Marked as read</span>
              </>
            )}
          </Link>
        </li>
      ))}
    </ol>
  )

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
      <div className="min-w-0 space-y-3 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
        <section aria-label="Book progress" className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold">Reading progress</h2>
          {progress && (
            <>
              <p role="status" className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 text-sm text-secondary">
                <span>{progress.completedChapterNumbers.length} of {progress.totalChapters} chapters completed</span>
                <span className="font-semibold tabular-nums text-primary">{progress.completionPercentage}%</span>
              </p>
              <div
                role="progressbar"
                aria-label="Chapters completed"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress.completionPercentage}
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border"
              >
                <div
                  className="h-full rounded-full bg-accent motion-safe:transition-[width]"
                  style={{ width: `${progress.completionPercentage}%` }}
                />
              </div>
            </>
          )}
          {progressState.status === 'loading' && (
            <p role="status" className="mt-2 text-sm text-secondary">Loading reading progress…</p>
          )}
          {progressState.status === 'error' && (
            <div className="mt-2 space-y-2">
              <p role="alert" className="text-sm text-error">Could not load reading progress.</p>
              <button type="button" className={navigationClass} onClick={retryLoad}>Try again</button>
            </div>
          )}
        </section>

        <nav aria-label="Chapters" className="hidden rounded-2xl border border-border bg-surface p-3 lg:block">
          <h2 className="px-3 pb-2 pt-1 text-sm font-semibold">Chapters</h2>
          {chapterLinks}
        </nav>

        <details ref={mobileMenu} className="group rounded-xl border border-border bg-surface lg:hidden">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
            <List aria-hidden="true" size={18} />
            Chapters
            <ChevronDown aria-hidden="true" size={17} className="ml-auto group-open:rotate-180 motion-safe:transition-transform" />
          </summary>
          <nav aria-label="Chapters" className="max-h-[45dvh] overflow-y-auto border-t border-border p-2">
            {chapterLinks}
          </nav>
        </details>
      </div>

      <div className="min-w-0 space-y-5">
        <header>
          <p className="mb-1 text-sm text-secondary">Chapter {activeChapter.chapterNumber}</p>
          <h2 ref={chapterHeading} tabIndex={-1} className="scroll-mt-20 wrap-break-word font-serif text-3xl leading-tight sm:text-4xl">
            {activeChapter.title}
          </h2>
        </header>

        <ReadingChapter
          key={activeChapter.chapterNumber}
          bookId={book.bookId}
          chapterNumber={activeChapter.chapterNumber}
          preferredFormat={preferredFormat}
          setPreferredFormat={setPreferredFormat}
          completionAction={progress && (
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              {isChapterComplete && (
                <p role="status" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent-soft px-3 text-sm font-semibold text-primary">
                  <Check aria-hidden="true" size={18} className="text-accent" /> Marked as read
                </p>
              )}
              <button
                type="button"
                disabled={savingChapterNumber !== null}
                onClick={() => void saveChapterCompletion(activeChapter.chapterNumber)}
                className={isChapterComplete
                  ? `${navigationClass} disabled:cursor-not-allowed disabled:opacity-60`
                  : 'inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-background hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60 motion-safe:transition-opacity'}
              >
                {!isChapterComplete && <Check aria-hidden="true" size={18} />}
                {isSavingChapter ? 'Saving…' : failedToSaveChapter ? `Retry marking this chapter as ${completionLabel}` : `Mark this chapter as ${completionLabel}`}
              </button>
              {failedToSaveChapter && (
                <p role="alert" className="text-sm text-error">Could not mark this chapter as {completionLabel}.</p>
              )}
            </div>
          )}
        />

        {(previous || next) && (
          <nav aria-label="Chapter navigation" className="flex flex-wrap items-center gap-2">
            {previous && (
              <Link to={`?chapter=${previous.chapterNumber}`} onClick={goToChapter} className={navigationClass}>
                <ChevronLeft aria-hidden="true" size={17} /> Previous
              </Link>
            )}
            {next && (
              <Link to={`?chapter=${next.chapterNumber}`} onClick={goToChapter} className={`${navigationClass} ml-auto`}>
                Next <ChevronRight aria-hidden="true" size={17} />
              </Link>
            )}
          </nav>
        )}
      </div>
    </div>
  )
}

function BookReadingScreen({ bookId }: { bookId: string }) {
  const [bookRequest, setBookRequest] = useState<ReadingRequest<PurchasedBookOverview>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getPurchasedBookOverview(bookId, controller.signal)
      .then((book) => {
        if (!controller.signal.aborted) setBookRequest({ status: 'ready', data: book })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setBookRequest({ status: 'error', statusCode: isAxiosError(error) ? error.response?.status : undefined })
        }
      })

    return () => controller.abort()
  }, [bookId, attempt])

  if (bookRequest.status === 'loading') {
    return <p role="status" className="text-sm text-secondary">Loading your book…</p>
  }

  if (bookRequest.status === 'error') {
    return (
      <ReadingError
        message={bookRequest.statusCode === 404 ? 'This book is unavailable.' : 'Could not load your book.'}
        statusCode={bookRequest.statusCode}
        onRetry={() => {
          setBookRequest({ status: 'loading' })
          setAttempt((current) => current + 1)
        }}
      />
    )
  }

  const book = bookRequest.data

  return (
    <>
      <header className="mb-7 flex items-center gap-4 border-b border-border pb-6 sm:gap-5">
        <PublishedBookCover url={book.coverImageUrl} loading="eager" className="aspect-[3/4] w-14 shrink-0 rounded-lg border border-border sm:w-18" />
        <div className="min-w-0">
          <h1 className="wrap-break-word font-serif text-3xl leading-tight sm:text-4xl">{book.title}</h1>
          {book.authorNames.length > 0 && (
            <p className="mt-1 wrap-break-word text-sm text-secondary">{book.authorNames.join(', ')}</p>
          )}
        </div>
      </header>
      <BookReader book={book} />
      <div className="mt-8 grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
        <div className="min-w-0 lg:col-start-2">
          <BookReviewSection key={book.bookId} bookId={book.bookId} />
        </div>
      </div>
    </>
  )
}

export default function BookReadingPage() {
  const { bookId } = useParams()

  return (
    <div className="min-h-screen bg-background text-primary">
      <header className="sticky top-0 z-10 border-b border-border bg-background">
        <div className="mx-auto flex max-w-7xl items-center px-4 py-2 sm:px-6 lg:px-8">
          <Link to="/my-books" className={navigationClass}>
            <ArrowLeft aria-hidden="true" size={17} /> Back to My Books
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-12 pt-6 sm:px-6 lg:px-8">
        {bookId ? <BookReadingScreen key={bookId} bookId={bookId} /> : (
          <p role="alert" className="text-sm text-error">This book is unavailable.</p>
        )}
      </main>
    </div>
  )
}
