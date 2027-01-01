import { Star } from 'lucide-react'
import type { BookRatingSummary } from '../../types/bookRatingReview'

export default function BookRatingDisplay({ summary }: { summary: BookRatingSummary }) {
  const averageRating = summary.averageRating
  const hasRatings = averageRating !== null && summary.totalRatings > 0

  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-secondary">
      <Star
        aria-hidden="true"
        size={16}
        className={hasRatings ? 'shrink-0 fill-accent text-accent' : 'shrink-0 text-muted'}
      />
      {hasRatings ? (
        <>
          <span className="font-semibold tabular-nums text-primary">
            {averageRating.toFixed(1)}
            <span className="sr-only"> out of 5</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>{summary.totalRatings} {summary.totalRatings === 1 ? 'rating' : 'ratings'}</span>
        </>
      ) : (
        <span>No ratings yet</span>
      )}
    </span>
  )
}
