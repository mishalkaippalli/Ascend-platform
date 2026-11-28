import { useState } from 'react'
import {
  CheckCircle,
  RefreshCw,
  Search,
  UserPlus,
} from 'lucide-react'

import type { Author } from '../../../types/author'

interface AuthorSelectionProps {
  authors: Author[]
  selectedAuthorIds: string[]
  isLoading: boolean
  error: string
  fieldError?: string

  onToggle: (authorId: string) => void
  onCreateClick: () => void
  onRetry: () => void
}

function AuthorSelection({
  authors,
  selectedAuthorIds,
  isLoading,
  error,
  fieldError,
  onToggle,
  onCreateClick,
  onRetry,
}: AuthorSelectionProps) {

  // Search is only needed inside this component.
  const [searchTerm, setSearchTerm] = useState('')

  const filteredAuthors = authors.filter((author) =>
    author.name.toLowerCase().includes(searchTerm.trim().toLowerCase()),
  )

  return (
    <section className="rounded-2xl border border-border bg-surface p-5 sm:p-7">

      {/* Section heading */}
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold">
            Authors <span className="text-error">*</span>
          </h2>

          <p className="mt-1 text-sm text-secondary">
            Select existing authors or create a new one.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateClick}
          disabled={selectedAuthorIds.length >= 20}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-accent transition hover:bg-background disabled:opacity-50"
        >
          <UserPlus className="h-4 w-4" />
          Create new author
        </button>
      </div>

      {/* Search authors */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary" />

        <input
          type="search"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Search authors by name..."
          className="w-full rounded-xl border border-border bg-background px-4 py-3 pl-10 text-primary placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
        />
      </div>

      {/* Loading state */}
      {isLoading ? (
        <div className="flex items-center gap-2 py-4 text-sm text-secondary">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Loading authors...
        </div>

      ) : error ? (

        /* Error state */
        <div
          role="alert"
          className="rounded-xl border border-error/20 bg-error/10 p-4 text-sm text-error"
        >
          <p>{error}</p>

          <button
            type="button"
            onClick={onRetry}
            className="mt-2 inline-flex items-center gap-2 font-medium underline"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>

      ) : filteredAuthors.length === 0 ? (

        /* Empty state */
        <div className="rounded-xl border border-border p-5 text-center">
          <p className="text-sm font-medium">
            {authors.length === 0
              ? 'You have not created any authors yet.'
              : 'No authors match your search.'}
          </p>

          <p className="mt-1 text-sm text-secondary">
            Create a new author to add them to your book.
          </p>
        </div>

      ) : (

        /* Author selection list */
        <div className="grid gap-3 sm:grid-cols-2">
          {filteredAuthors.map((author) => {
            const isSelected = selectedAuthorIds.includes(author.id)

            return (
              <label
                key={author.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                  isSelected
                    ? 'border-accent bg-background'
                    : 'border-border hover:bg-background'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => onToggle(author.id)}
                  className="mt-1 h-4 w-4 accent-current"
                />

                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    {author.name}
                  </span>

                  {author.origin && (
                    <span className="mt-1 block text-sm text-secondary">
                      {author.origin}
                    </span>
                  )}
                </span>

                {isSelected && (
                  <CheckCircle className="h-5 w-5 shrink-0 text-accent" />
                )}
              </label>
            )
          })}
        </div>
      )}

      {/* Selected author count */}
      {selectedAuthorIds.length > 0 && (
        <p className="mt-4 text-sm text-secondary">
          {selectedAuthorIds.length} author
          {selectedAuthorIds.length === 1 ? '' : 's'} selected
        </p>
      )}

      {selectedAuthorIds.length >= 20 && (
        <p className="mt-2 text-xs text-secondary">
          Maximum of 20 authors reached.
        </p>
      )}

      {/* Validation error */}
      {fieldError && (
        <p className="mt-2 text-sm text-error">
          {fieldError}
        </p>
      )}

    </section>
  )
}

export default AuthorSelection
