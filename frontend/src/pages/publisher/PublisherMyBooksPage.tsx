import { useEffect, useState, type FormEvent } from 'react'
import { isAxiosError } from 'axios'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Layers,
  RefreshCw,
} from 'lucide-react'

import { getPublisherBooks } from '../../services/publisher/bookService'

import type {
  GetPublisherBooksParams,
  PublisherBookListItem,
  PublisherBookStatus,
  PublisherBooksPagination,
} from '../../types/publisherBook'

const statusLabels: Record<PublisherBookStatus, string> = {
  draft: 'Draft',
  pending_review: 'Under review',
  approved: 'Verified · Awaiting publication',
  rejected: 'Rejected',
  published: 'Published',
}

const statusStyles: Record<PublisherBookStatus, string> = {
  draft: 'border border-border bg-background text-secondary',
  pending_review: 'bg-accent-soft text-accent',
  approved: 'bg-accent-soft text-primary',
  rejected: 'border border-border bg-surface text-primary',
  published: 'bg-accent-soft text-accent',
}

function formatPrice(price: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(price)
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date))
}

function PublisherMyBooksPage() {
  const [books, setBooks] = useState<PublisherBookListItem[]>([])
  const [pagination, setPagination] =
    useState<PublisherBooksPagination | null>(null)

  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<PublisherBookStatus | ''>('')

  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)

  // Retrieve the publisher's books whenever the filters or page change.
  useEffect(() => {
    let isCancelled = false

    async function loadBooks() {
      setIsLoading(true)
      setError('')

      try {
        const params: GetPublisherBooksParams = {
          page,
          limit: 10,
          sortBy: 'updatedAt',
          sortOrder: 'desc',
        }

        if (status) {
          params.status = status
        }

        if (search) {
          params.search = search
        }

        const result = await getPublisherBooks(params)

        if (!isCancelled) {
          setBooks(result.books)
          setPagination(result.pagination)
        }
      } catch (error: unknown) {
        if (!isCancelled) {
          if (isAxiosError(error)) {
            setError(
              error.response?.data?.message ||
                'Unable to load your books. Please try again.',
            )
          } else {
            setError('Something went wrong while loading your books.')
          }
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadBooks()

    return () => {
      isCancelled = true
    }
  }, [page, status, search, refreshKey])

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
  }

  function handleStatusChange(value: string) {
    setStatus(value as PublisherBookStatus | '')
    setPage(1)
  }

  function handleClearFilters() {
    setSearchInput('')
    setSearch('')
    setStatus('')
    setPage(1)
  }

  return (
    <div className="bg-background text-primary">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Page introduction */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-accent">
              Publisher Workspace
            </p>

            <h1 className="mt-2 font-serif text-3xl sm:text-4xl">
              My Books
            </h1>

            <p className="mt-2 max-w-2xl text-secondary">
              Manage your books and keep track of their publishing status.
            </p>
          </div>

          <Link
            to="/publisher/books/new"
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-background transition hover:opacity-90"
          >
            <Plus size={18} />
            Add a New Book
          </Link>
        </div>

        {/* Search and status filters */}
        <section className="mt-8 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <div className="flex flex-col gap-4 md:flex-row">
            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-1 gap-2"
            >
              <div className="relative flex-1">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />

                <input
                  type="text"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search books by title..."
                  className="w-full rounded-xl border border-border bg-background py-3 pl-10 pr-4 text-sm text-primary outline-none transition focus:border-accent"
                />
              </div>

              <button
                type="submit"
                className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-background transition hover:opacity-90"
              >
                Search
              </button>
            </form>

            <select
              value={status}
              onChange={(event) => handleStatusChange(event.target.value)}
              aria-label="Filter books by status"
              className="rounded-xl border border-border bg-background px-4 py-3 text-sm text-primary outline-none focus:border-accent"
            >
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="pending_review">Under review</option>
              <option value="approved">Verified · Awaiting publication</option>
              <option value="rejected">Rejected</option>
              <option value="published">Published</option>
            </select>
          </div>

          {(search || status) && (
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-sm text-secondary">
                Showing filtered results
              </p>

              <button
                type="button"
                onClick={handleClearFilters}
                className="text-sm font-medium text-accent hover:underline"
              >
                Clear filters
              </button>
            </div>
          )}
        </section>

        {/* Book list heading */}
        <div className="mt-8 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold">Your collection</h2>

            <p className="mt-1 text-sm text-secondary">
              {pagination
                ? `${pagination.total} book${pagination.total === 1 ? '' : 's'} found`
                : 'Your submitted and unpublished books'}
            </p>
          </div>
        </div>

        {/* Loading state */}
        {isLoading && (
          <div className="mt-6 rounded-2xl border border-border bg-surface p-12 text-center">
            <RefreshCw
              size={25}
              className="mx-auto animate-spin text-accent"
            />

            <p className="mt-4 text-sm text-secondary">
              Loading your books...
            </p>
          </div>
        )}

        {/* Error state */}
        {!isLoading && error && (
          <div className="mt-6 rounded-2xl border border-border bg-surface p-8 text-center">
            <p className="text-sm text-primary">{error}</p>

            <button
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-background hover:opacity-90"
            >
              <RefreshCw size={16} />
              Try again
            </button>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !error && books.length === 0 && (
          <div className="mt-6 rounded-2xl border border-dashed border-border bg-surface p-8 text-center sm:p-12">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <BookOpen size={27} />
            </span>

            <h2 className="mt-4 text-lg font-semibold">
              {search || status
                ? 'No books found'
                : 'You have not added any books yet'}
            </h2>

            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-secondary">
              {search || status
                ? 'Try changing your search or status filter.'
                : 'Start your publishing journey by adding your first book.'}
            </p>

            {search || status ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-5 rounded-lg px-4 py-2.5 text-sm font-semibold text-accent transition hover:bg-accent-soft"
              >
                Clear filters
              </button>
            ) : (
              <Link
                to="/publisher/books/new"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-background transition hover:opacity-90"
              >
                <Plus size={17} />
                Add your first book
              </Link>
            )}
          </div>
        )}

        {/* Book cards */}
        {!isLoading && !error && books.length > 0 && (
          <section className="mt-6 space-y-4" aria-label="Your books">
            {books.map((book) => (
              <Link
                key={book.id}
                to={`/publisher/books/${book.id}`}
                className="block rounded-2xl border border-border bg-surface p-4 transition hover:border-accent hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row">
                  {/* Cover image */}
                  <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-background sm:size-28">
                    {book.coverImage?.url ? (
                      <img
                        src={book.coverImage.url}
                        alt={book.title}
                        className="size-full object-cover"
                      />
                    ) : (
                      <BookOpen size={30} className="text-muted" />
                    )}
                  </div>

                  {/* Book information */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h3 className="text-lg font-semibold">
                          {book.title}
                        </h3>

                        <p className="mt-1 text-sm text-secondary">
                          {book.slug}
                        </p>
                      </div>

                      <span
                        className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[book.status]}`}
                      >
                        {statusLabels[book.status]}
                      </span>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm text-secondary">
                      <div className="flex items-center gap-2">
                        <Layers size={16} className="text-muted" />
                        <span>{book.totalChapters} chapters</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <CalendarDays size={16} className="text-muted" />
                        <span>Updated {formatDate(book.updatedAt)}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {book.salePrice !== null ? (
                        <>
                          <span className="font-semibold">
                            {formatPrice(book.salePrice)}
                          </span>

                          <span className="text-sm text-muted line-through">
                            {formatPrice(book.price)}
                          </span>
                        </>
                      ) : (
                        <span className="font-semibold">
                          {formatPrice(book.price)}
                        </span>
                      )}
                    </div>

                    {book.status === 'pending_review' &&
                      book.submittedAt && (
                        <p className="mt-3 text-xs text-secondary">
                          Submitted on {formatDate(book.submittedAt)}
                        </p>
                      )}
                  </div>
                </div>
              </Link>
            ))}
          </section>
        )}

        {/* Pagination */}
        {!isLoading &&
          !error &&
          pagination &&
          pagination.totalPages > 1 && (
            <div className="mt-8 flex items-center justify-between gap-4">
              <p className="text-sm text-secondary">
                Page {pagination.page} of {pagination.totalPages}
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={17} />
                  Previous
                </button>

                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((current) => current + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          )}
      </div>
    </div>
  )
}

export default PublisherMyBooksPage
