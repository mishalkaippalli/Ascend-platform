import { useId, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { PublishedBook } from '../../types/publicBook'
import { PublishedBookCover } from './PublishedBookCover'
import { PublishedBookPrice } from './PublishedBookPrice'

interface PublishedBookCardProps {
  book: PublishedBook
  wishlistAction?: ReactNode
}

export function PublishedBookCard({ book, wishlistAction }: PublishedBookCardProps) {
  const titleId = useId()
  const { pathname, search } = useLocation()

  return (
    <div className="relative h-full">
      <Link
        to={`/books/${encodeURIComponent(book.slug)}`}
        state={{ fromHome: pathname === '/', catalogPath: pathname, catalogSearch: search }}
        aria-labelledby={titleId}
        className="group flex h-full flex-col overflow-hidden rounded-xl border border-muted/40 bg-background transition hover:border-accent hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <PublishedBookCover url={book.coverImageUrl} className="aspect-[4/5]" />

        <div className="flex flex-1 flex-col gap-2 p-4">
          <h3 id={titleId} className="break-words font-semibold group-hover:underline">
            {book.title}
          </h3>

          {book.authorNames.length > 0 && (
            <p className="break-words text-sm text-secondary">
              By {book.authorNames.join(', ')}
            </p>
          )}

          {book.categories.length > 0 && (
            <ul aria-label="Categories" className="flex flex-wrap gap-1.5">
              {book.categories.map((category) => (
                <li
                  key={category.id}
                  className="max-w-full break-words rounded-full bg-surface px-2 py-0.5 text-xs text-secondary"
                >
                  {category.name}
                </li>
              ))}
            </ul>
          )}

          {book.language && (
            <p className="break-words text-sm text-secondary">
              Language: <span className="capitalize">{book.language}</span>
            </p>
          )}

          <PublishedBookPrice
            price={book.price}
            salePrice={book.salePrice}
            className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2 text-sm font-semibold"
          />
        </div>
      </Link>

      {wishlistAction && (
        <div className="absolute right-3 top-3">
          {wishlistAction}
        </div>
      )}
    </div>
  )
}
