import axios from 'axios'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import BookDetails from '../../components/books/BookDetails'
import ChapterContent from '../../components/books/ChapterContent'
import ChapterList from '../../components/books/ChapterList'
import useAuth from '../../hooks/useAuth'
import {
  getAdminBookChapter,
  getAdminBookDetails,
  reviewAdminBook,
  type BookReviewRequest,
} from '../../services/admin/bookService'
import type { AdminBookDetails, AdminBookStatus } from '../../types/adminBook'
import type { BookChapterDetails, BookChapterOverview } from '../../types/bookChapter'

const statusLabels: Record<AdminBookStatus, string> = {
  pending_review: 'Pending review',
  approved: 'Verified · Awaiting publication',
  rejected: 'Rejected',
  published: 'Published',
}

const actionMessages = {
  verify: 'Book verified.',
  reject: 'Book rejected. The publisher can see your feedback.',
  publish: 'Book published.',
}

const panelClass = 'space-y-4 rounded-2xl border border-border bg-surface p-5'
const focusClass = 'transition focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50'
const buttonClass = 'rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-background ' + focusClass
const primaryButtonClass = 'rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-background hover:opacity-90 ' + focusClass
const dateFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })
const priceFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

type LoadResult<Key, Data> = { key: Key } & ({ data: Data } | { error: string })
type ReviewDecision =
  | { action: 'verify' }
  | { action: 'reject'; reason: string }
  | { action: 'publish' }

interface ChapterSelection {
  number: number
}

function ChapterReview({
  bookId,
  chapters,
}: {
  bookId: string
  chapters: readonly BookChapterOverview[]
}) {
  const [selection, setSelection] = useState<ChapterSelection | null>(null)
  const [result, setResult] = useState<LoadResult<ChapterSelection, BookChapterDetails> | null>(null)

  useEffect(() => {
    if (!selection) return

    const controller = new AbortController()
    void getAdminBookChapter(bookId, selection.number, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key: selection, data })
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setResult({ key: selection, error: 'Unable to load this chapter.' })
        }
      })

    return () => controller.abort()
  }, [bookId, selection])

  const current = result?.key === selection ? result : null
  const chapter = current && 'data' in current ? current.data : null
  const error = current && 'error' in current ? current.error : null

  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <div className={panelClass}>
        <ChapterList
          chapters={chapters}
          selectedChapterNumber={selection?.number ?? null}
          onSelect={(number) => setSelection((current) =>
            current?.number === number ? current : { number },
          )}
        />
      </div>

      {chapters.length > 0 && !selection && (
        <p className={panelClass + ' text-secondary'}>Select a chapter to review its content.</p>
      )}
      {selection && !current && (
        <p role="status" className={panelClass + ' text-secondary'}>Loading chapter…</p>
      )}
      {selection && error && (
        <div className={panelClass}>
          <p role="alert" className="text-error">{error}</p>
          <button type="button" className={buttonClass} onClick={() => setSelection({ ...selection })}>
            Try again
          </button>
        </div>
      )}
      {selection && chapter && (
        <div className="min-w-0 space-y-3">
          <ChapterContent
            title={`${chapter.chapterNumber}. ${chapter.title}`}
            readingContent={chapter.readingContent}
            audioUrl={chapter.media.audio?.url}
            videoUrl={chapter.media.video?.url}
          />
          {(chapter.media.audio || chapter.media.video) && (
            <button type="button" className={buttonClass} onClick={() => setSelection({ ...selection })}>
              Reload chapter media
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function AdminBookReview({ bookId }: { bookId: string }) {
  const { user } = useAuth()
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<LoadResult<number, AdminBookDetails> | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [showReject, setShowReject] = useState(false)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void getAdminBookDetails(bookId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key: version, data })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const text = axios.isAxiosError(error) && error.response?.status === 404
          ? 'This book is unavailable for review.'
          : 'Unable to load the book.'
        setResult({ key: version, error: text })
      })

    return () => controller.abort()
  }, [bookId, version])

  const current = result?.key === version ? result : null
  const book = current && 'data' in current ? current.data : null
  const error = current && 'error' in current ? current.error : null
  const canReview = book?.status === 'pending_review'
  const canPublish = book?.status === 'approved' && book.reviewedBy === user?.id

  function reloadBook() {
    setConfirmed(false)
    setShowReject(false)
    setReason('')
    setVersion((current) => current + 1)
  }

  async function saveDecision(decision: ReviewDecision) {
    if (!book || saving) return

    const request: BookReviewRequest = { ...decision, submissionCount: book.submissionCount }
    setSaving(true)
    setNotice(null)
    try {
      await reviewAdminBook(book.id, request)
      setNotice({ kind: 'success', text: actionMessages[decision.action] })
    } catch (error: unknown) {
      const response = axios.isAxiosError<{ message?: string }>(error) ? error.response : undefined
      if (response?.status !== 409) {
        setNotice({
          kind: 'error',
          text: response?.data?.message ?? 'Unable to save the review decision.',
        })
        return
      }
      setNotice({ kind: 'error', text: 'This submission changed. Review the refreshed details before acting.' })
    } finally {
      setSaving(false)
    }

    reloadBook()
  }

  function handleReject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (canReview && reason.trim()) {
      void saveDecision({ action: 'reject', reason: reason.trim() })
    }
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 px-4 py-10 text-primary sm:px-6 lg:px-8">
      <Link to="/admin/books" className="rounded text-sm font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-accent">
        Back to Manage Books
      </Link>

      {notice && (
        <p role={notice.kind === 'error' ? 'alert' : 'status'} className={notice.kind === 'error' ? 'text-error' : 'text-success'}>
          {notice.text}
        </p>
      )}
      {!current && <p role="status" className="text-secondary">Loading book…</p>}
      {error && (
        <div className={panelClass}>
          <p role="alert" className="text-error">{error}</p>
          <button type="button" className={buttonClass} onClick={reloadBook}>
            Try again
          </button>
        </div>
      )}

      {book && (
        <>
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]">
            <BookDetails
              title={book.title}
              description={book.description}
              authors={book.authors.map((author) => author.name)}
              categories={book.categories.map((category) => category.name)}
              coverUrl={book.coverImage?.url}
              previewText={book.previewText}
              audioUrl={book.audioPreview?.url}
              videoUrl={book.promotionalVideo?.url}
            />

            <aside aria-label="Book review" className={panelClass}>
              <h2 className="text-lg font-semibold">Book review</h2>
              <p className="inline-block rounded-full bg-accent-soft px-3 py-1 text-sm font-medium text-primary">
                {statusLabels[book.status]}
              </p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-secondary">Publisher</dt>
                <dd className="break-words">{book.publisher.name ?? 'Unavailable'}</dd>
                <dt className="text-secondary">Language</dt>
                <dd>{book.language}</dd>
                <dt className="text-secondary">Price</dt>
                <dd>{priceFormatter.format(book.price)}</dd>
                {book.salePrice !== null && <>
                  <dt className="text-secondary">Sale price</dt>
                  <dd>{priceFormatter.format(book.salePrice)}</dd>
                </>}
                {book.submittedAt && <>
                  <dt className="text-secondary">Submitted</dt>
                  <dd>{dateFormatter.format(new Date(book.submittedAt))}</dd>
                </>}
                {book.reviewedBy && <>
                  <dt className="text-secondary">{book.status === 'rejected' ? 'Reviewed by' : 'Verified by'}</dt>
                  <dd>{book.reviewerName ?? 'Unavailable'}</dd>
                </>}
                {book.reviewedAt && <>
                  <dt className="text-secondary">Reviewed</dt>
                  <dd>{dateFormatter.format(new Date(book.reviewedAt))}</dd>
                </>}
                {book.publishedAt && <>
                  <dt className="text-secondary">Published</dt>
                  <dd>{dateFormatter.format(new Date(book.publishedAt))}</dd>
                </>}
              </dl>

              {book.rejectionReason && (
                <div className="space-y-1 border-t border-border pt-3">
                  <h3 className="text-sm font-semibold">Rejection reason</h3>
                  <p className="whitespace-pre-wrap break-words text-sm text-secondary">{book.rejectionReason}</p>
                </div>
              )}

              {canReview && (
                <div className="space-y-3 border-t border-border pt-3">
                  <label className="flex items-start gap-2 text-sm text-secondary">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      disabled={saving}
                      onChange={(event) => setConfirmed(event.target.checked)}
                      className="mt-0.5 accent-accent focus-visible:ring-2 focus-visible:ring-accent"
                    />
                    I reviewed the book and its chapters.
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={primaryButtonClass} disabled={saving || !confirmed}
                      onClick={() => void saveDecision({ action: 'verify' })}>
                      Verify
                    </button>
                    <button type="button" className={buttonClass + ' text-error'} disabled={saving}
                      aria-expanded={showReject} onClick={() => setShowReject((open) => !open)}>
                      Reject
                    </button>
                  </div>
                  {showReject && (
                    <form onSubmit={handleReject} className="space-y-2">
                      <label htmlFor="rejection-reason" className="block text-sm font-medium">Reason for rejection</label>
                      <textarea
                        id="rejection-reason"
                        rows={4}
                        value={reason}
                        maxLength={1000}
                        disabled={saving}
                        required
                        onChange={(event) => setReason(event.target.value)}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-accent"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button type="submit" className={primaryButtonClass} disabled={saving || !reason.trim()}>
                          Confirm rejection
                        </button>
                        <button type="button" className={buttonClass} disabled={saving} onClick={() => {
                          setShowReject(false)
                          setReason('')
                        }}>
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {canPublish && (
                <button type="button" className={primaryButtonClass} disabled={saving}
                  onClick={() => void saveDecision({ action: 'publish' })}>
                  Publish
                </button>
              )}
              {book.status === 'approved' && !canPublish && (
                <p className="text-sm text-secondary">The admin who verified this book can publish it.</p>
              )}
              {saving && <p role="status" className="text-sm text-secondary">Saving decision…</p>}
              {(book.coverImage || book.audioPreview || book.promotionalVideo) && (
                <div className="border-t border-border pt-3">
                  <button type="button" className={buttonClass} disabled={saving} onClick={reloadBook}>
                    Reload book media
                  </button>
                </div>
              )}
            </aside>
          </div>

          <ChapterReview bookId={book.id} chapters={book.chapters} />
        </>
      )}
    </div>
  )
}

export default function AdminBookDetailsPage() {
  const { bookId } = useParams<{ bookId: string }>()
  if (!bookId) return null
  return <AdminBookReview key={bookId} bookId={bookId} />
}
