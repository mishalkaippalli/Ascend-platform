import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PublishedBookCard } from '../../components/books/PublishedBookCard'
import { getPublishedBooks } from '../../services/bookCatalogService'
import type { PublishedBooksResult } from '../../types/publicBook'

type CatalogState =
  | { status: 'loading' }
  | { status: 'ready'; result: PublishedBooksResult }
  | { status: 'error' }

const BOOKS_PER_PAGE = 12

function ExplorePage() {
  const [page, setPage] = useState(1)
  const [retryCount, setRetryCount] = useState(0)
  const [catalog, setCatalog] = useState<CatalogState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()

    getPublishedBooks({ page, limit: BOOKS_PER_PAGE }, controller.signal)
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
  }, [page, retryCount])

  function goToPage(nextPage: number) {
    setCatalog({ status: 'loading' })
    setPage(nextPage)
  }

  function retryPage() {
    setCatalog({ status: 'loading' })
    setRetryCount((count) => count + 1)
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-serif text-4xl leading-tight text-primary sm:text-5xl">
        Explore books
      </h1>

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
            {catalog.result.books.length > 0 ? (
              <ul className="grid grid-cols-1 gap-5 min-[400px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {catalog.result.books.map((book) => (
                  <li key={book.id} className="min-w-0">
                    <PublishedBookCard book={book} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-secondary">
                {page === 1 ? 'No books published yet.' : 'No books on this page.'}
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
                    onClick={() => goToPage(page - 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-surface disabled:opacity-40"
                  >
                    <ChevronLeft aria-hidden="true" size={17} />
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= catalog.result.pagination.totalPages}
                    onClick={() => goToPage(page + 1)}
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
      </div>
    </div>
  )
}

export default ExplorePage
