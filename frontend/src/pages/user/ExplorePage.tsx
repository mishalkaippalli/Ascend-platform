import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { AddToCartButton } from '../../components/books/AddToCartButton'
import { PublishedBookCard } from '../../components/books/PublishedBookCard'
import { WishlistButton } from '../../components/books/WishlistButton'
import { GuestAccountDialog } from '../../components/user/GuestAccountDialog'
import useAuth from '../../hooks/useAuth'
import { useWishlistStatus } from '../../hooks/useWishlistStatus'
import { getPublishedBooks } from '../../services/bookCatalogService'
import type { PublishedBooksResult } from '../../types/publicBook'

type CatalogState =
  | { status: 'loading' }
  | { status: 'ready'; result: PublishedBooksResult }
  | { status: 'error' }

const BOOKS_PER_PAGE = 12

function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const categoryParam = params.get('categoryId') ?? ''
  const categoryId = /^[0-9a-f]{24}$/i.test(categoryParam) ? categoryParam.toLowerCase() : ''
  const search = params.get('search')?.trim().slice(0, 100) ?? ''
  const pageParam = params.get('page') ?? ''
  const requestedPage = Number(pageParam)
  const page = /^\d+$/.test(pageParam) && Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? requestedPage
    : 1

  function goToPage(nextPage: number) {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      if (nextPage === 1) next.delete('page')
      else next.set('page', String(nextPage))
      return next
    })
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-serif text-4xl leading-tight text-primary sm:text-5xl">
        Explore books
      </h1>
      <BookCatalog
        key={JSON.stringify([page, categoryId, search])}
        page={page}
        categoryId={categoryId}
        search={search}
        onPageChange={goToPage}
      />
    </div>
  )
}

function BookCatalog({ page, categoryId, search, onPageChange }: {
  page: number
  categoryId: string
  search: string
  onPageChange: (page: number) => void
}) {
  const [retryCount, setRetryCount] = useState(0)
  const [catalog, setCatalog] = useState<CatalogState>({ status: 'loading' })
  const { search: catalogSearch } = useLocation()
  const { user, isLoading: isAuthLoading } = useAuth()
  const guestDialog = useRef<HTMLDialogElement>(null)
  const isGuest = !isAuthLoading && user === null
  const showBookActions = isGuest || user?.role === 'user'
  const bookIds = catalog.status === 'ready'
    ? catalog.result.books.map((book) => book.id)
    : []
  const {
    getBookAction,
    toggleBook,
    isLoading: isWishlistLoading,
    error: wishlistError,
  } = useWishlistStatus(bookIds)
  const hasActionError = bookIds.some((bookId) => getBookAction(bookId).status === 'error')
  const wishlistMessage = wishlistError ?? (hasActionError ? 'Could not update your wishlist. Try again.' : null)

  useEffect(() => {
    const controller = new AbortController()

    getPublishedBooks(
      { page, limit: BOOKS_PER_PAGE, categoryId: categoryId || undefined, search: search || undefined },
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setCatalog({ status: 'ready', result })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCatalog({ status: 'error' })
        }
      })

    // Cancel requests for a page the reader has left.
    return () => controller.abort()
  }, [page, categoryId, search, retryCount])

  function retryPage() {
    setCatalog({ status: 'loading' })
    setRetryCount((count) => count + 1)
  }

  return (
    <div className="mt-8">
      {catalog.status === 'loading' && (
        <p role="status" className="text-sm text-secondary">
          Loading books…
        </p>
      )}

      {catalog.status === 'error' && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-error">
            Couldn’t load books.
          </p>
          <button
            type="button"
            onClick={retryPage}
            className="rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-surface"
          >
            Try again
          </button>
        </div>
      )}

      {catalog.status === 'ready' && (
        <>
          {wishlistMessage && (
            <p role="alert" className="mb-4 text-sm text-error">{wishlistMessage}</p>
          )}
          {catalog.result.books.length > 0 ? (
            <ul className="grid grid-cols-1 gap-5 min-[400px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {catalog.result.books.map((book) => {
                const action = getBookAction(book.id)

                return (
                  <li key={book.id} className="min-w-0">
                    <PublishedBookCard
                      book={book}
                      cartAction={showBookActions ? (
                        <AddToCartButton
                          key={user?.id ?? 'guest'}
                          bookId={book.id}
                          bookTitle={book.title}
                          variant="compact"
                          catalogSearch={catalogSearch}
                        />
                      ) : undefined}
                      wishlistAction={showBookActions ? (
                        <WishlistButton
                          bookTitle={book.title}
                          saved={action.saved}
                          pending={isWishlistLoading || Boolean(wishlistError) || action.status === 'pending'}
                          opensAccountDialog={isGuest}
                          onClick={() => {
                            if (isGuest) guestDialog.current?.showModal()
                            else void toggleBook(book.id)
                          }}
                        />
                      ) : undefined}
                    />
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-sm text-secondary">
              {page > 1
                ? 'No books on this page.'
                : categoryId || search
                  ? 'No books match your filters.'
                  : 'No books published yet.'}
            </p>
          )}

          {(page > 1 || catalog.result.pagination.totalPages > 1) && (
            <nav
              aria-label="Book catalog pagination"
              className="mt-8 flex flex-wrap items-center justify-between gap-4"
            >
              {page <= catalog.result.pagination.totalPages && (
                <p className="text-sm text-secondary">
                  Page {page} of {catalog.result.pagination.totalPages}
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => onPageChange(page - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-surface disabled:opacity-40"
                >
                  <ChevronLeft aria-hidden="true" size={17} />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= catalog.result.pagination.totalPages}
                  onClick={() => onPageChange(page + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-surface disabled:opacity-40"
                >
                  Next
                  <ChevronRight aria-hidden="true" size={17} />
                </button>
              </div>
            </nav>
          )}
        </>
      )}
      {isGuest && (
        <GuestAccountDialog
          dialogRef={guestDialog}
          action="wishlist"
          loginState={{ fromCatalog: true, catalogSearch }}
        />
      )}
    </div>
  )
}

export default ExplorePage
