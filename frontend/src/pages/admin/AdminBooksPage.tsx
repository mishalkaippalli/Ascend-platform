import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { getAdminBooks } from '../../services/admin/bookService'
import type { AdminBooksResult, AdminBookStatus } from '../../types/adminBook'

const statusLabels: Record<AdminBookStatus, string> = {
  pending_review: 'Pending review',
  approved: 'Verified',
  rejected: 'Rejected',
  published: 'Published',
}

const inputClass = 'w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-primary outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20'
const buttonClass = 'rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium transition hover:bg-background focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40'
const dateFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })

interface QueueQuery {
  page: number
  status: AdminBookStatus
  search: string
}

type QueueResult = { query: QueueQuery } & (
  | { data: AdminBooksResult }
  | { error: string }
)

export default function AdminBooksPage() {
  const [query, setQuery] = useState<QueueQuery>({
    page: 1,
    status: 'pending_review',
    search: '',
  })
  const [searchInput, setSearchInput] = useState('')
  const [result, setResult] = useState<QueueResult | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadBooks() {
      try {
        const data = await getAdminBooks(query, controller.signal)
        if (!controller.signal.aborted) {
          setResult({ query, data })
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({ query, error: 'Unable to load books.' })
        }
      }
    }

    void loadBooks()
    return () => controller.abort()
  }, [query])

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setQuery((current) => ({
      ...current,
      page: 1,
      search: searchInput.trim(),
    }))
  }

  function reloadBooks() {
    // Keep the current filters and page while requesting fresh results.
    setQuery((current) => ({ ...current }))
  }

  const currentResult = result?.query === query ? result : null
  const isRefreshing = result !== null && !currentResult
  const data = currentResult && 'data' in currentResult ? currentResult.data : null
  const error = currentResult && 'error' in currentResult ? currentResult.error : null

  return (
    <div className="bg-background text-primary">
      <div className="mx-auto max-w-[1600px] space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif text-3xl sm:text-4xl">Manage Books</h1>
          <button
            type="button"
            className={`${buttonClass} inline-flex items-center gap-2`}
            disabled={!currentResult}
            onClick={reloadBooks}
          >
            <RefreshCw
              size={16}
              className={isRefreshing ? 'motion-safe:animate-spin' : undefined}
              aria-hidden="true"
            />
            {isRefreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        <div className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_14rem] sm:p-5">
          <form onSubmit={handleSearch} className="space-y-1.5">
            <label htmlFor="admin-book-search" className="block text-sm font-medium">
              Book title
            </label>
            <div className="flex items-stretch gap-2">
              <input
                id="admin-book-search"
                type="search"
                className={inputClass}
                value={searchInput}
                maxLength={100}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              <button type="submit" className={buttonClass}>Search</button>
            </div>
          </form>

          <label className="block space-y-1.5 text-sm font-medium">
            <span className="block">Status</span>
            <select
              value={query.status}
              className={inputClass}
              onChange={(event) => {
                const status = event.target.value as AdminBookStatus
                setQuery((current) => ({ ...current, status, page: 1 }))
              }}
            >
              {Object.entries(statusLabels).map(([status, label]) => (
                <option key={status} value={status}>{label}</option>
              ))}
            </select>
          </label>
        </div>

        {!currentResult && (
          <p role="status" className="rounded-2xl border border-border bg-surface p-6 text-secondary">
            Loading books…
          </p>
        )}

        {error && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-6">
            <p role="alert" className="text-error">{error}</p>
            <button
              type="button"
              className={buttonClass}
              onClick={reloadBooks}
            >
              Try again
            </button>
          </div>
        )}

        {data && (
          <section aria-label="Book results" className="space-y-4">
            {data.books.length === 0 ? (
              <p className="rounded-2xl border border-border bg-surface p-6 text-secondary">
                No books match these filters on this page.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
                <table className="w-full min-w-[36rem] text-left text-sm">
                  <thead className="border-b border-border bg-background text-secondary">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">Book</th>
                      <th scope="col" className="px-4 py-3 font-medium">Publisher</th>
                      <th scope="col" className="px-4 py-3 font-medium">Status</th>
                      <th scope="col" className="px-4 py-3 font-medium">Submitted</th>
                      <th scope="col" className="px-4 py-3 font-medium">Open</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.books.map((book) => (
                      <tr key={book.id}>
                        <th scope="row" className="px-4 py-3 font-semibold">{book.title}</th>
                        <td className="px-4 py-3 text-secondary">{book.publisher.name ?? 'Unavailable'}</td>
                        <td className="px-4 py-3 text-secondary">{statusLabels[book.status]}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-secondary">
                          {book.submittedAt ? dateFormatter.format(new Date(book.submittedAt)) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            to={'/admin/books/' + encodeURIComponent(book.id)}
                            aria-label={'Open ' + book.title}
                            className="rounded font-medium text-primary underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            Open
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {(data.pagination.totalPages > 1 || query.page > 1) && (
              <nav aria-label="Book pages" className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  className={buttonClass}
                  disabled={query.page === 1}
                  onClick={() => setQuery((current) => ({ ...current, page: current.page - 1 }))}
                >
                  Previous
                </button>
                <p className="text-sm text-secondary">Page {data.pagination.page}</p>
                <button
                  type="button"
                  className={buttonClass}
                  disabled={query.page >= data.pagination.totalPages}
                  onClick={() => setQuery((current) => ({ ...current, page: current.page + 1 }))}
                >
                  Next
                </button>
              </nav>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
