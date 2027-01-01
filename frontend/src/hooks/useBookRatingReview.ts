import { useEffect, useRef, useState } from 'react'
import {
  deleteMyBookReview,
  getMyBookReview,
  saveMyBookReview,
} from '../services/user/bookRatingReviewService'
import type { BookRatingReview, SaveBookRatingReview } from '../types/bookRatingReview'

type BookRatingReviewState =
  | { status: 'loading' }
  | { status: 'ready'; review: BookRatingReview | null }
  | { status: 'error' }

type PendingAction = 'saving' | 'deleting'

interface ReviewSnapshot {
  bookId: string
  attempt: number
  state: BookRatingReviewState
  pendingAction: PendingAction | null
  actionError: string | null
  successMessage: string | null
}

interface ReviewRequestScope {
  bookId: string
  attempt: number
  controller: AbortController
  busy: boolean
}

export function useBookRatingReview(bookId: string) {
  const [attempt, setAttempt] = useState(0)
  const [snapshot, setSnapshot] = useState<ReviewSnapshot | null>(null)
  const requestScope = useRef<ReviewRequestScope | null>(null)
  const current = snapshot?.bookId === bookId && snapshot.attempt === attempt
    ? snapshot
    : null
  const state: BookRatingReviewState = current?.state ?? { status: 'loading' }

  useEffect(() => {
    const scope: ReviewRequestScope = {
      bookId,
      attempt,
      controller: new AbortController(),
      busy: false,
    }
    requestScope.current = scope

    function finishLoad(nextState: BookRatingReviewState) {
      if (scope.controller.signal.aborted) return
      setSnapshot({
        bookId,
        attempt,
        state: nextState,
        pendingAction: null,
        actionError: null,
        successMessage: null,
      })
    }

    getMyBookReview(bookId, scope.controller.signal)
      .then((review) => finishLoad({ status: 'ready', review }))
      .catch(() => finishLoad({ status: 'error' }))

    return () => {
      scope.controller.abort()
      if (requestScope.current === scope) requestScope.current = null
    }
  }, [bookId, attempt])

  function retryLoad() {
    if (state.status === 'error') setAttempt((count) => count + 1)
  }

  async function runAction(
    action: PendingAction,
    operation: () => Promise<BookRatingReview | null>,
  ): Promise<boolean> {
    const scope = requestScope.current
    if (
      !current || state.status !== 'ready' || !scope || scope.busy ||
      scope.bookId !== bookId || scope.attempt !== attempt ||
      scope.controller.signal.aborted
    ) return false

    scope.busy = true
    setSnapshot({ ...current, pendingAction: action, actionError: null, successMessage: null })

    try {
      const review = await operation()
      if (scope.controller.signal.aborted) return false
      setSnapshot({
        ...current,
        state: { status: 'ready', review },
        pendingAction: null,
        actionError: null,
        successMessage: action === 'saving' ? 'Your review has been saved.' : 'Your review has been deleted.',
      })
      return true
    } catch {
      if (!scope.controller.signal.aborted) {
        setSnapshot({
          ...current,
          pendingAction: null,
          actionError: action === 'saving'
            ? 'Could not save your review. Please try again.'
            : 'Could not delete your review. Please try again.',
          successMessage: null,
        })
      }
      return false
    } finally {
      scope.busy = false
    }
  }

  return {
    state,
    pendingAction: current?.pendingAction ?? null,
    actionError: current?.actionError ?? null,
    successMessage: current?.successMessage ?? null,
    retryLoad,
    saveReview: (review: SaveBookRatingReview) => runAction('saving', () => saveMyBookReview(bookId, review)),
    deleteReview: () => runAction('deleting', async () => {
      await deleteMyBookReview(bookId)
      return null
    }),
  }
}
