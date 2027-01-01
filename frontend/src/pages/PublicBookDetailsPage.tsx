import { isAxiosError } from 'axios'
import { ArrowLeft, BookOpen, ChevronRight, Moon, Sun } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { AddToCartButton } from '../components/books/AddToCartButton'
import BookRatingDisplay from '../components/books/BookRatingDisplay'
import StoreShortcuts from '../components/user/StoreShortcuts'
import { PublishedBookContents } from '../components/books/PublishedBookContents'
import { PublishedBookCover } from '../components/books/PublishedBookCover'
import { PublishedBookPreviews } from '../components/books/PublishedBookPreviews'
import { PublishedBookPrice } from '../components/books/PublishedBookPrice'
import { PublishedBookReadingSample } from '../components/books/PublishedBookReadingSample'
import PublicBookReviews from '../components/books/PublicBookReviews'
import { WishlistButton } from '../components/books/WishlistButton'
import { GuestAccountDialog } from '../components/user/GuestAccountDialog'
import useAuth from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { useWishlistStatus } from '../hooks/useWishlistStatus'
import { getPublishedBookDetails } from '../services/bookCatalogService'
import type { PublishedBookDetails } from '../types/publicBook'

type BookDetailsState =
  | { status: 'loading' }
  | { status: 'ready'; book: PublishedBookDetails }
  | { status: 'not-found' }
  | { status: 'error' }

function PublicBookDetailsPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const { state } = useLocation()
  const { user } = useAuth()
  const { theme, setTheme } = useTheme()
  const fromPublicCatalog = state?.catalogPath === '/books'
  const fromExplore = user?.role === 'user' && state?.fromHome !== true && !fromPublicCatalog
  const fromWishlist = user?.role === 'user' && state?.catalogPath === '/wishlist'
  const browse = fromWishlist
    ? { pathname: '/wishlist', label: 'Back to wishlist' }
    : fromPublicCatalog
      ? { pathname: '/books', label: 'Back to books' }
      : fromExplore
        ? { pathname: '/explore', label: 'Back to Explore' }
        : { pathname: '/', label: 'Back to home' }
  const catalogSearch = typeof state?.catalogSearch === 'string' && state.catalogSearch.startsWith('?')
    ? state.catalogSearch
    : ''
  const browseTo = { pathname: browse.pathname, search: browse.pathname === '/' ? '' : catalogSearch }

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [slug])

  function toggleTheme() {
    const isDark =
      theme === 'dark' ||
      (theme === 'system' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches)

    setTheme(isDark ? 'light' : 'dark')
  }

  return (
    <div className="min-h-screen bg-background text-primary">
      <header className="sticky top-0 z-50 border-b border-border bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link to={browseTo} className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-xl bg-primary text-background">
              <BookOpen aria-hidden="true" size={22} />
            </span>
            <span className="font-serif text-2xl">Ascend</span>
          </Link>

          {user?.role === 'user' && <div className="ml-auto mr-2"><StoreShortcuts userId={user.id} /></div>}
          <button
            type="button"
            aria-label="Toggle color theme"
            onClick={toggleTheme}
            className="grid size-10 place-items-center rounded-lg border border-border text-secondary transition hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Moon aria-hidden="true" size={19} className="dark:hidden" />
            <Sun aria-hidden="true" size={19} className="hidden dark:block" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-16 pt-6 sm:px-8 sm:pt-8">
        <Link
          to={browseTo}
          className="inline-flex items-center gap-2 rounded text-sm font-medium text-secondary transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          {browse.label}
        </Link>

        {/* Remount when the slug changes so the previous book cannot linger. */}
        <BookDetailsContent
          key={slug}
          slug={slug}
          catalogSearch={fromPublicCatalog ? catalogSearch : undefined}
        />
      </main>
    </div>
  )
}

function BookDetailsContent({ slug, catalogSearch }: { slug: string; catalogSearch?: string }) {
  const [state, setState] = useState<BookDetailsState>(
    slug ? { status: 'loading' } : { status: 'not-found' },
  )
  const [retryCount, setRetryCount] = useState(0)
  const readingDialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!slug) return

    const controller = new AbortController()

    getPublishedBookDetails(slug, controller.signal)
      .then((book) => {
        if (!controller.signal.aborted) setState({ status: 'ready', book })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        const notFound = isAxiosError(error) && error.response?.status === 404
        setState({ status: notFound ? 'not-found' : 'error' })
      })

    return () => controller.abort()
  }, [slug, retryCount])

  if (state.status === 'loading') {
    return (
      <p role="status" className="mt-8 text-sm text-secondary">
        Loading book details…
      </p>
    )
  }

  if (state.status === 'not-found') {
    return (
      <h1 className="mt-8 font-serif text-3xl">This book is unavailable.</h1>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm text-error">
          Couldn’t load this book.
        </p>
        <button
          type="button"
          onClick={() => {
            setState({ status: 'loading' })
            setRetryCount((count) => count + 1)
          }}
          className="rounded-lg border border-border px-3 py-2 text-sm font-medium transition hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Try again
        </button>
      </div>
    )
  }

  const { book } = state
  const hasMedia = Boolean(book.promotionalVideo || book.audioPreview)
  const readSampleAction = book.previewText.trim() ? (
    <button
      type="button"
      onClick={() => readingDialog.current?.showModal()}
      aria-haspopup="dialog"
      aria-controls="reading-sample"
      className={`group items-center gap-2.5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
        hasMedia
          ? 'flex w-full rounded-xl border border-border bg-surface p-4 text-left font-semibold text-primary hover:border-accent/60 focus-visible:ring-offset-background sm:px-5'
          : 'inline-flex rounded-lg bg-primary px-4 py-2.5 font-medium text-background hover:opacity-90 focus-visible:ring-offset-surface'
      }`}
    >
      <BookOpen
        aria-hidden="true"
        size={18}
        className={hasMedia ? 'shrink-0 text-accent' : 'shrink-0'}
      />
      Read sample
      {hasMedia && (
        <ChevronRight
          aria-hidden="true"
          size={17}
          className="ml-auto shrink-0 text-secondary group-hover:text-primary"
        />
      )}
    </button>
  ) : null

  return (
    <>
      <div
        className={`mt-6 grid items-start gap-5 sm:gap-6 ${
          hasMedia ? 'lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]' : ''
        }`}
      >
        <BookOverview
          book={book}
          readSampleAction={hasMedia ? null : readSampleAction}
          catalogSearch={catalogSearch}
        />
        <PublishedBookPreviews
          promotionalVideo={book.promotionalVideo}
          audioPreview={book.audioPreview}
          readSampleAction={readSampleAction}
        />
      </div>
      <PublishedBookContents chapters={book.chapters} />
      <div id="book-reviews" tabIndex={-1} className="mt-8 scroll-mt-28 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
        <PublicBookReviews key={book.id} bookId={book.id} />
      </div>
      <PublishedBookReadingSample
        text={book.previewText}
        dialogRef={readingDialog}
      />
    </>
  )
}

function BookOverview({
  book,
  readSampleAction,
  catalogSearch,
}: {
  book: PublishedBookDetails
  readSampleAction: ReactNode
  catalogSearch?: string
}) {
  const [descriptionExpanded, setDescriptionExpanded] = useState(false)
  const { user, isLoading: isAuthLoading } = useAuth()
  const guestDialog = useRef<HTMLDialogElement>(null)
  const isGuest = !isAuthLoading && user === null
  const showWishlist = isGuest || user?.role === 'user'
  const {
    getBookAction,
    toggleBook,
    isLoading: isWishlistLoading,
    error: wishlistError,
  } = useWishlistStatus([book.id])
  const action = getBookAction(book.id)
  const wishlistMessage = wishlistError ?? (action.status === 'error' ? 'Could not update your wishlist. Try again.' : null)
  const hasLongDescription =
    book.description.length > 360 || book.description.split('\n').length > 4

  return (
    <section
      aria-labelledby="book-title"
      className="grid items-start gap-x-5 gap-y-5 rounded-2xl border border-border bg-surface p-5 min-[460px]:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] sm:gap-x-6 sm:p-6"
    >
      <PublishedBookCover
        url={book.coverImageUrl}
        loading="eager"
        className="mx-auto aspect-[3/4] w-full max-w-36 rounded-xl border border-muted/40 shadow-sm"
      />

      <div className="min-w-0">
        <h1
          id="book-title"
          className="break-words font-serif text-3xl leading-tight sm:text-4xl"
        >
          {book.title}
        </h1>

        {book.authorNames.length > 0 && (
          <p className="mt-3 break-words text-base font-medium text-secondary">
            By {book.authorNames.join(', ')}
          </p>
        )}
        {book.publisherName && (
          <p className="mt-1 break-words text-sm text-secondary">
            Published by {book.publisherName}
          </p>
        )}

        <a
          href="#book-reviews"
          className="mt-3 inline-flex rounded underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <BookRatingDisplay summary={book.ratingSummary} />
          <span className="sr-only"> — View ratings and reviews</span>
        </a>

        {book.categories.length > 0 && (
          <ul aria-label="Categories" className="mt-4 flex flex-wrap gap-2">
            {book.categories.map((category) => (
              <li
                key={category.id}
                className="max-w-full break-words rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-secondary"
              >
                {category.name}
              </li>
            ))}
          </ul>
        )}

        {(book.language || book.totalChapters > 0) && (
          <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {book.language && (
              <div className="flex items-baseline gap-2">
                <dt className="text-secondary">Language</dt>
                <dd className="min-w-0 break-words font-medium capitalize">
                  {book.language}
                </dd>
              </div>
            )}
            {book.totalChapters > 0 && (
              <div className="flex items-baseline gap-2">
                <dt className="text-secondary">Chapters</dt>
                <dd className="font-medium">{book.totalChapters}</dd>
              </div>
            )}
          </dl>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <PublishedBookPrice
            price={book.price}
            salePrice={book.salePrice}
            className="flex flex-wrap items-baseline gap-x-3 text-2xl font-semibold"
          />
          <AddToCartButton
            key={user?.id ?? 'guest'}
            bookId={book.id}
            catalogSearch={catalogSearch}
          />
          {readSampleAction}
          {showWishlist && (
            <WishlistButton
              bookTitle={book.title}
              saved={action.saved}
              pending={isWishlistLoading || Boolean(wishlistError) || action.status === 'pending'}
              variant="labeled"
              opensAccountDialog={isGuest}
              onClick={() => {
                if (isGuest) guestDialog.current?.showModal()
                else void toggleBook(book.id)
              }}
            />
          )}
        </div>
        {wishlistMessage && (
          <p role="alert" className="mt-3 text-sm text-error">{wishlistMessage}</p>
        )}
      </div>

      <div className="col-span-full min-w-0 border-t border-border pt-4">
        <h2 className="font-serif text-2xl">About this book</h2>
        <p
          id="book-description"
          className={`mt-2 max-w-prose whitespace-pre-line break-words leading-7 text-secondary ${
            hasLongDescription && !descriptionExpanded ? 'line-clamp-4' : ''
          }`}
        >
          {book.description}
        </p>
        {hasLongDescription && (
          <button
            type="button"
            aria-expanded={descriptionExpanded}
            aria-controls="book-description"
            onClick={() => setDescriptionExpanded((expanded) => !expanded)}
            className="mt-2 rounded text-sm font-medium underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {descriptionExpanded ? 'Show less' : 'Show full description'}
          </button>
        )}
      </div>
      {isGuest && (
        <GuestAccountDialog
          dialogRef={guestDialog}
          action="wishlist"
          loginState={catalogSearch === undefined ? undefined : { fromCatalog: true, catalogSearch }}
        />
      )}
    </section>
  )
}

export default PublicBookDetailsPage
