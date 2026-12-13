import { BookOpen } from 'lucide-react'
import { useState } from 'react'
import type { PublishedBook } from '../../types/publicBook'

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
})

export function PublishedBookCard({ book }: { book: PublishedBook }) {
  const [failedCoverUrl, setFailedCoverUrl] = useState<string | null>(null)
  const coverUrl = book.coverImageUrl

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border border-muted/40 bg-background">
      <div className="relative grid aspect-[4/5] place-items-center overflow-hidden bg-surface">
        {coverUrl && coverUrl !== failedCoverUrl ? (
          <img
            src={coverUrl}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-contain"
            onError={() => setFailedCoverUrl(coverUrl)}
          />
        ) : (
          <BookOpen aria-hidden="true" size={36} className="text-muted" />
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="break-words font-semibold">{book.title}</h3>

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

        <p className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2 text-sm font-semibold">
          {book.salePrice === null ? (
            priceFormatter.format(book.price)
          ) : (
            <>
              <span>
                <span className="sr-only">Sale price </span>
                {priceFormatter.format(book.salePrice)}
              </span>
              <span className="font-normal text-secondary">
                <span className="sr-only">Original price </span>
                <s>{priceFormatter.format(book.price)}</s>
              </span>
            </>
          )}
        </p>
      </div>
    </article>
  )
}
