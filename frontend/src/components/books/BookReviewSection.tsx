import { Star } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useBookRatingReview } from '../../hooks/useBookRatingReview'
import type { BookRatingReview, SaveBookRatingReview } from '../../types/bookRatingReview'

const secondaryButtonClass = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50 motion-safe:transition-colors'

function ReviewForm({ review, pendingAction, onSave, onDelete }: {
  review: BookRatingReview | null
  pendingAction: 'saving' | 'deleting' | null
  onSave: (data: SaveBookRatingReview) => Promise<boolean>
  onDelete: () => Promise<boolean>
}) {
  const [rating, setRating] = useState(review?.rating ?? 0)
  const [reviewText, setReviewText] = useState(review?.reviewText ?? '')
  const formId = useId()
  const busy = pendingAction !== null
  const changed = rating !== (review?.rating ?? 0) || reviewText.trim() !== (review?.reviewText ?? '')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || rating < 1 || !changed) return
    void onSave({ rating, reviewText: reviewText.trim() })
  }

  return (
    <form onSubmit={submit} className="space-y-5" aria-busy={busy}>
      <fieldset disabled={busy} className="space-y-2">
        <legend className="text-sm font-medium text-primary">Your rating</legend>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((value) => (
              <label key={value} className="relative cursor-pointer">
                <input
                  type="radio"
                  name={`${formId}-rating`}
                  value={value}
                  checked={rating === value}
                  onChange={() => setRating(value)}
                  required
                  className="peer sr-only"
                />
                <span className="flex size-11 items-center justify-center rounded-lg peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-disabled:cursor-not-allowed peer-disabled:opacity-50 motion-safe:transition-colors hover:bg-accent-soft">
                  <Star
                    aria-hidden="true"
                    size={25}
                    className={value <= rating ? 'fill-accent text-accent' : 'text-muted'}
                  />
                </span>
                <span className="sr-only">{value} {value === 1 ? 'star' : 'stars'}</span>
              </label>
            ))}
          </div>
          <span className="text-sm text-secondary" aria-live="polite">
            {rating ? `${rating} out of 5` : 'Select a rating'}
          </span>
        </div>
      </fieldset>

      <div className="space-y-2">
        <label htmlFor={`${formId}-text`} className="block text-sm font-medium text-primary">
          Your review <span className="font-normal text-secondary">(optional)</span>
        </label>
        <textarea
          id={`${formId}-text`}
          value={reviewText}
          onChange={(event) => setReviewText(event.target.value)}
          disabled={busy}
          rows={4}
          aria-describedby={`${formId}-help`}
          placeholder="What did you enjoy? What could have been better?"
          className="block w-full resize-y rounded-xl border border-border bg-background px-4 py-3 text-sm leading-relaxed text-primary placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
        />
        <p id={`${formId}-help`} className="text-xs leading-relaxed text-secondary">
          Your rating and review will be public with your display name. Please avoid sharing personal information.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || rating < 1 || !changed}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-background hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-50 motion-safe:transition-opacity"
        >
          {pendingAction === 'saving' ? 'Saving...' : review ? 'Update review' : 'Save review'}
        </button>
        {review && (
          <button type="button" disabled={busy} onClick={() => void onDelete()} className={secondaryButtonClass}>
            {pendingAction === 'deleting' ? 'Deleting...' : 'Delete review'}
          </button>
        )}
      </div>
    </form>
  )
}

export default function BookReviewSection({ bookId }: { bookId: string }) {
  const { state, pendingAction, actionError, successMessage, retryLoad, saveReview, deleteReview } = useBookRatingReview(bookId)
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <div className="mb-5 space-y-1">
        <h2 id={headingId} className="font-serif text-2xl text-primary">Your review</h2>
        <p className="text-sm leading-relaxed text-secondary">Share your experience to help others discover their next book.</p>
      </div>

      {state.status === 'loading' && <p role="status" className="text-sm text-secondary">Loading your review...</p>}
      {state.status === 'error' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="alert" className="text-sm text-error">Could not load your review.</p>
          <button type="button" onClick={retryLoad} className={secondaryButtonClass}>Try again</button>
        </div>
      )}
      {state.status === 'ready' && (
        <ReviewForm
          key={`${bookId}:${state.review?.id ?? 'new'}:${state.review?.updatedAt ?? ''}`}
          review={state.review}
          pendingAction={pendingAction}
          onSave={saveReview}
          onDelete={deleteReview}
        />
      )}
      {actionError && <p role="alert" className="mt-4 text-sm text-error">{actionError}</p>}
      {successMessage && <p role="status" className="mt-4 text-sm text-accent">{successMessage}</p>}
    </section>
  )
}
