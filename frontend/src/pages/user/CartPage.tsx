import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PublishedBookCover } from '../../components/books/PublishedBookCover'
import { getCart, removeCartBook } from '../../services/user/cartService'
import type { CartResult } from '../../types/cart'

type CartState =
  | { status: 'loading' }
  | { status: 'ready'; cart: CartResult }
  | { status: 'error' }

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
})

function CartPage() {
  const [state, setState] = useState<CartState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [removingBookId, setRemovingBookId] = useState<string | null>(null)
  const [removalError, setRemovalError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    getCart(controller.signal)
      .then((cart) => {
        if (!controller.signal.aborted) setState({ status: 'ready', cart })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' })
      })

    return () => controller.abort()
  }, [attempt])

  function reload() {
    setState({ status: 'loading' })
    setAttempt((previous) => previous + 1)
  }

  async function removeBook(bookId: string) {
    if (removingBookId !== null) return

    setRemovingBookId(bookId)
    setRemovalError(null)
    try {
      await removeCartBook(bookId)
      reload()
    } catch {
      setRemovalError('Could not remove this book. Try again.')
    } finally {
      setRemovingBookId(null)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-serif text-4xl leading-tight text-primary sm:text-5xl">My cart</h1>

      {state.status === 'loading' && (
        <p role="status" className="mt-8 text-sm text-secondary">Loading your cart…</p>
      )}

      {state.status === 'error' && (
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-error">Could not load your cart.</p>
          <button
            type="button"
            onClick={reload}
            className="rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-surface"
          >
            Try again
          </button>
        </div>
      )}

      {state.status === 'ready' && state.cart.items.length === 0 && (
        <div className="mt-8 rounded-xl border border-border bg-surface px-6 py-10 text-center">
          <p className="text-lg font-medium">Your cart is empty.</p>
          <Link
            to="/explore"
            className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-background transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
          >
            Explore books
          </Link>
        </div>
      )}

      {state.status === 'ready' && state.cart.items.length > 0 && (
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          <div className="min-w-0">
            {removalError && <p role="alert" className="mb-4 text-sm text-error">{removalError}</p>}
            <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
              {state.cart.items.map(({ bookId, book, unitPriceInPaise }) => (
                <li key={bookId} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-2 p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:p-5">
                  <PublishedBookCover url={book?.coverImageUrl ?? null} className="row-span-2 h-20 w-14 rounded-md border border-border sm:row-span-1" />
                  <div className="min-w-0">
                    {book ? (
                      <>
                        <Link
                          to={`/books/${encodeURIComponent(book.slug)}`}
                          className="break-words font-semibold hover:underline focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          {book.title}
                        </Link>
                        {book.authorNames.length > 0 && (
                          <p className="mt-1 break-words text-sm text-secondary">By {book.authorNames.join(', ')}</p>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-secondary">This book is currently unavailable.</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:flex-col sm:items-end">
                    {unitPriceInPaise !== null && (
                      <p className="font-semibold tabular-nums">{priceFormatter.format(unitPriceInPaise / 100)}</p>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${book?.title ?? 'unavailable book'} from cart`}
                      aria-busy={removingBookId === bookId}
                      disabled={removingBookId !== null}
                      onClick={() => void removeBook(bookId)}
                      className="min-h-10 rounded text-sm text-secondary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
                    >
                      {removingBookId === bookId ? 'Removing…' : 'Remove'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <dl className="rounded-xl border border-border bg-surface p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <dt className="font-medium text-secondary">Subtotal</dt>
              <dd className="text-xl font-semibold tabular-nums">{priceFormatter.format(state.cart.subtotalInPaise / 100)}</dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  )
}

export default CartPage
