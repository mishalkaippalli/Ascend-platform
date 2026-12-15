import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PublishedBookCard } from '../../components/books/PublishedBookCard'
import { WishlistButton } from '../../components/books/WishlistButton'
import { getWishlist, removeWishlistBook } from '../../services/user/wishlistService'
import type { WishlistResult } from '../../types/wishlist'

const BOOKS_PER_PAGE = 12

type WishlistState =
  | { status: 'loading' }
  | { status: 'ready'; result: WishlistResult }
  | { status: 'error' }

function WishlistPage() {
  const [params, setParams] = useSearchParams()
  const pageParam = params.get('page') ?? '1'
  const requestedPage = Number(pageParam)
  const page = /^\d+$/.test(pageParam) && Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? requestedPage
    : 1

  const goToPage = useCallback((nextPage: number, replace = false) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      if (nextPage === 1) next.delete('page')
      else next.set('page', String(nextPage))
      return next
    }, { replace })
  }, [setParams])

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-serif text-4xl leading-tight text-primary sm:text-5xl">My wishlist</h1>
      <WishlistList key={page} page={page} onPageChange={goToPage} />
    </div>
  )
}

function WishlistList({ page, onPageChange }: {
  page: number
  onPageChange: (page: number, replace?: boolean) => void
}) {
  const [state, setState] = useState<WishlistState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [removingBookId, setRemovingBookId] = useState<string | null>(null)
  const [removalError, setRemovalError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    getWishlist({ page, limit: BOOKS_PER_PAGE }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return

        const lastPage = Math.max(1, result.pagination.totalPages)
        if (page > lastPage) {
          onPageChange(lastPage, true)
          return
        }

        setState({ status: 'ready', result })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' })
      })

    return () => controller.abort()
  }, [page, attempt, onPageChange])

  function reload() {
    setState({ status: 'loading' })
    setAttempt((previous) => previous + 1)
  }

  async function removeBook(bookId: string) {
    if (removingBookId !== null) return

    setRemovingBookId(bookId)
    setRemovalError(false)

    try {
      await removeWishlistBook(bookId)
      reload()
    } catch {
      setRemovalError(true)
    } finally {
      setRemovingBookId(null)
    }
  }

  if (state.status === 'loading') {
    return <p role="status" className="mt-8 text-sm text-secondary">Loading your wishlist…</p>
  }

  if (state.status === 'error') {
    return (
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm text-error">Could not load your wishlist.</p>
        <button
          type="button"
          onClick={reload}
          className="rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-surface"
        >
          Try again
        </button>
      </div>
    )
  }

  const { items, pagination } = state.result

  if (items.length === 0) {
    return (
      <div className="mt-8 rounded-xl border border-border bg-surface px-6 py-10 text-center">
        <p className="text-lg font-medium">Your wishlist is empty.</p>
        <Link
          to="/explore"
          className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-background transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Explore books
        </Link>
      </div>
    )
  }

  return (
    <div className="mt-8">
      {removalError && (
        <p role="alert" className="mb-4 text-sm text-error">Could not remove this book. Try again.</p>
      )}
      <fieldset disabled={removingBookId !== null} className="min-w-0">
        <legend className="sr-only">Saved books</legend>
        <ul className="grid grid-cols-1 gap-5 min-[400px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {items.map(({ book, bookId }) => {
            const removeAction = (
              <WishlistButton
                bookTitle={book?.title ?? 'Unavailable book'}
                saved
                pending={removingBookId === bookId}
                onClick={() => void removeBook(bookId)}
              />
            )

            return (
              <li key={bookId} className="min-w-0">
                {book ? (
                  <PublishedBookCard book={book} wishlistAction={removeAction} />
                ) : (
                  <div className="relative flex h-full min-h-32 items-center rounded-xl border border-border bg-surface p-4 pr-16">
                    <p className="text-sm text-secondary">This book is currently unavailable.</p>
                    <div className="absolute right-3 top-3">{removeAction}</div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </fieldset>

      {pagination.totalPages > 1 && (
        <nav aria-label="Wishlist pagination" className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-secondary">Page {page} of {pagination.totalPages}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || removingBookId !== null}
              onClick={() => onPageChange(page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-surface disabled:opacity-40"
            >
              <ChevronLeft aria-hidden="true" size={17} />
              Previous
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages || removingBookId !== null}
              onClick={() => onPageChange(page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-surface disabled:opacity-40"
            >
              Next
              <ChevronRight aria-hidden="true" size={17} />
            </button>
          </div>
        </nav>
      )}
    </div>
  )
}

export default WishlistPage
