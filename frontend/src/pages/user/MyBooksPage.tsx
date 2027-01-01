import { BookOpen } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PaginationControls from '../../components/PaginationControls'
import BookRatingDisplay from '../../components/books/BookRatingDisplay'
import { PublishedBookCover } from '../../components/books/PublishedBookCover'
import { getMyBooks } from '../../services/user/myBooksService'
import type { MyBooksResult } from '../../types/myBooks'

const BOOKS_PER_PAGE = 12

type MyBooksState =
  | { status: 'loading' }
  | { status: 'ready'; result: MyBooksResult }
  | { status: 'error' }

function MyBooksPage() {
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
      <h1 className="font-serif text-4xl leading-tight text-primary sm:text-5xl">My Books</h1>
      <MyBooksList key={page} page={page} onPageChange={goToPage} />
    </div>
  )
}

function MyBooksList({ page, onPageChange }: {
  page: number
  onPageChange: (page: number, replace?: boolean) => void
}) {
  const [state, setState] = useState<MyBooksState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getMyBooks({ page, limit: BOOKS_PER_PAGE }, controller.signal)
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

  if (state.status === 'loading') {
    return <p role="status" className="mt-8 text-sm text-secondary">Loading your books…</p>
  }

  if (state.status === 'error') {
    return (
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm text-error">Could not load your books.</p>
        <button
          type="button"
          onClick={reload}
          className="rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-surface focus-visible:ring-2 focus-visible:ring-accent"
        >
          Try again
        </button>
      </div>
    )
  }

  const { items, pagination } = state.result

  if (items.length === 0) {
    return (
      <div className="mt-8 rounded-xl border border-border bg-surface px-6 py-12 text-center">
        <BookOpen aria-hidden="true" className="mx-auto mb-4 text-secondary" size={32} />
        <h2 className="text-lg font-semibold">Your library is empty</h2>
        <p className="mt-2 text-sm text-secondary">Books you purchase will appear here.</p>
        <Link
          to="/explore"
          className="mt-5 inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-background transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Explore books
        </Link>
      </div>
    )
  }

  return (
    <div className="mt-8">
      <ul className="grid grid-cols-1 gap-5 min-[400px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {items.map(({ bookId, book }) => (
          <li key={bookId} className="min-w-0">
            <article className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-background">
              <PublishedBookCover url={book?.coverImageUrl ?? null} className="aspect-[4/5]" />
              <div className="flex flex-1 flex-col gap-4 p-4">
                <div>
                  <h2 className="break-words font-semibold">{book?.title ?? 'Book unavailable'}</h2>
                  {book && book.authorNames.length > 0 && (
                    <p className="mt-1 break-words text-sm text-secondary">
                      By {book.authorNames.join(', ')}
                    </p>
                  )}
                  {book && (
                    <div className="mt-2">
                      <BookRatingDisplay summary={book.ratingSummary} />
                    </div>
                  )}
                </div>
                {book && (
                  <Link
                    to={`/my-books/${encodeURIComponent(bookId)}/read`}
                    aria-label={`Read ${book.title}`}
                    className="mt-auto inline-flex min-h-11 items-center justify-center self-start rounded-lg bg-primary px-4 py-2 text-sm font-medium text-background hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    Read book
                  </Link>
                )}
              </div>
            </article>
          </li>
        ))}
      </ul>

      {pagination.totalPages > 1 && (
        <PaginationControls
          label="My Books pagination"
          page={page}
          totalPages={pagination.totalPages}
          onPageChange={onPageChange}
          className="mt-8 flex flex-wrap items-center justify-between gap-4"
        >
          <p className="text-sm text-secondary">Page {page} of {pagination.totalPages}</p>
        </PaginationControls>
      )}
    </div>
  )
}

export default MyBooksPage
