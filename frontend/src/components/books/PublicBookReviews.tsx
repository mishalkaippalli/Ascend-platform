import { Star } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import PaginationControls from '../PaginationControls'
import { getBookReviews } from '../../services/bookReviewService'
import type { BookReviewsResult } from '../../types/bookRatingReview'

const REVIEWS_PER_PAGE = 5
const buttonClass = 'inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-medium text-primary hover:bg-background focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40 motion-safe:transition-colors'
const reviewDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

type ReviewsState =
  | { status: 'loading' }
  | { status: 'ready'; result: BookReviewsResult }
  | { status: 'error' }

function RatingStars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="inline-flex gap-1">
      {[0, 1, 2, 3, 4].map((index) => (
        <span key={index} className="relative block size-4" aria-hidden="true">
          <Star size={16} className="text-muted" />
          <span
            className="absolute inset-y-0 left-0 overflow-hidden"
            style={{ width: `${Math.max(0, Math.min(1, rating - index)) * 100}%` }}
          >
            <Star size={16} className="fill-accent text-accent" />
          </span>
        </span>
      ))}
    </span>
  )
}

function ReviewsPage({ bookId, page, onPageChange }: {
  bookId: string
  page: number
  onPageChange: (page: number) => void
}) {
  const [state, setState] = useState<ReviewsState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getBookReviews(bookId, { page, limit: REVIEWS_PER_PAGE }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setState({ status: 'ready', result })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' })
      })
    return () => controller.abort()
  }, [bookId, page, attempt])

  if (state.status === 'loading') {
    return <p role="status" className="text-sm text-secondary">Loading ratings and reviews...</p>
  }

  if (state.status === 'error') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="alert" className="text-sm text-error">Could not load reviews.</p>
        <button type="button" className={buttonClass} onClick={() => {
          setState({ status: 'loading' })
          setAttempt((value) => value + 1)
        }}>Try again</button>
      </div>
    )
  }

  const { reviews, summary, pagination } = state.result
  const average = summary.averageRating

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-border bg-background p-4">
        {average !== null ? (
          <>
            <p className="flex items-baseline gap-2">
              <span className="font-serif text-4xl tabular-nums text-primary">{average.toFixed(1)}</span>
              <span className="text-sm text-secondary">out of 5</span>
            </p>
            <div className="space-y-1.5">
              <RatingStars rating={Number(average.toFixed(1))} />
              <p className="text-sm text-secondary">{summary.totalRatings} {summary.totalRatings === 1 ? 'rating' : 'ratings'}</p>
            </div>
          </>
        ) : (
          <p className="text-sm text-secondary">No ratings yet. Have access to this book? Share your experience from the reading page.</p>
        )}
      </div>

      {reviews.length > 0 ? (
        <ul className="divide-y divide-border">
          {reviews.map((review) => (
            <li key={review.id} className="space-y-3 py-5 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="min-w-0 wrap-break-word text-sm font-semibold text-primary">{review.reviewerName}</h3>
                <time dateTime={review.createdAt} className="text-xs text-secondary">{reviewDate.format(new Date(review.createdAt))}</time>
              </div>
              <RatingStars rating={review.rating} />
              {review.reviewText && (
                <p className="whitespace-pre-wrap wrap-break-word text-sm leading-7 text-secondary">{review.reviewText}</p>
              )}
            </li>
          ))}
        </ul>
      ) : summary.totalRatings > 0 ? (
        <p role="status" className="text-sm text-secondary">There are no reviews on this page.</p>
      ) : null}

      {(pagination.totalPages > 1 || page > 1) && (
        <PaginationControls
          label="Review pages"
          page={page}
          totalPages={pagination.totalPages}
          onPageChange={onPageChange}
          className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"
          buttonClassName={buttonClass}
        >
          <p role="status" className="text-sm text-secondary">
            {page > pagination.totalPages ? 'This review page is no longer available.' : `Page ${page} of ${pagination.totalPages}`}
          </p>
        </PaginationControls>
      )}
    </div>
  )
}

export default function PublicBookReviews({ bookId }: { bookId: string }) {
  const [page, setPage] = useState(1)
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)

  function changePage(nextPage: number) {
    setPage(nextPage)
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <section aria-labelledby={headingId} className="rounded-2xl border border-border bg-surface p-5 sm:p-7">
      <h2 ref={heading} id={headingId} tabIndex={-1} className="mb-5 scroll-mt-28 font-serif text-2xl text-primary sm:text-3xl">Ratings &amp; reviews</h2>
      <ReviewsPage key={`${bookId}:${page}`} bookId={bookId} page={page} onPageChange={changePage} />
    </section>
  )
}
