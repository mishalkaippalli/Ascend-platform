import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { z } from 'zod'
import { CheckoutPayment } from '../../components/user/CheckoutPayment'
import { getOrder } from '../../services/user/orderService'
import type { OrderSummary } from '../../types/order'

type CheckoutState =
  | { status: 'loading' }
  | { status: 'ready'; order: OrderSummary }
  | { status: 'error' }

const checkoutNoticeSchema = z.object({
  excludedItems: z.array(z.object({
    reason: z.enum(['already_owned', 'unavailable']),
  })),
})

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
})

function CheckoutSummary({ orderId }: { orderId: string }) {
  const [state, setState] = useState<CheckoutState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getOrder(orderId, controller.signal)
      .then((order) => {
        if (!controller.signal.aborted) setState({ status: 'ready', order })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' })
      })

    return () => controller.abort()
  }, [orderId, attempt])

  if (state.status === 'loading') {
    return <p role="status" className="mt-6 text-secondary">Loading your order…</p>
  }

  if (state.status === 'error') {
    return (
      <div className="mt-6">
        <p role="alert">Could not load this order.</p>
        <button
          type="button"
          className="mt-3 rounded-lg border border-border px-4 py-2"
          onClick={() => {
            setState({ status: 'loading' })
            setAttempt((value) => value + 1)
          }}
        >
          Try again
        </button>
      </div>
    )
  }

  const { order } = state
  return (
    <section className="mt-6 rounded-xl border border-border bg-surface p-5">
      <p className="text-sm text-secondary">
        {order.status === 'completed' ? 'Order completed' : 'Pending checkout'}
      </p>
      <ul className="mt-3 divide-y divide-border">
        {order.items.map((item) => (
          <li key={item.bookId} className="flex items-baseline justify-between gap-4 py-3">
            <span className="min-w-0 break-words">{item.title}</span>
            <span className="shrink-0 tabular-nums">
              {priceFormatter.format(item.unitPriceInPaise / 100)}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex justify-between gap-4 border-t border-border pt-4 font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{priceFormatter.format(order.totalInPaise / 100)}</span>
      </div>
      {order.status === 'pending' && (
        <CheckoutPayment
          orderId={order.orderId}
          amountInPaise={order.totalInPaise}
          onCompleted={() => {
            setState({
              status: 'ready',
              order: { ...order, status: 'completed' },
            })
          }}
        />
      )}
      {order.status === 'completed' && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm font-medium text-primary">
            Purchase completed successfully.
          </p>
          <Link
            to="/my-books"
            className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-background transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
          >
            Go to My Books
          </Link>
        </div>
      )}
    </section>
  )
}

function CheckoutPage() {
  const { orderId } = useParams()
  const location = useLocation()
  const notice = checkoutNoticeSchema.safeParse(location.state)
  const excluded = notice.success ? notice.data.excludedItems : []
  const ownedCount = excluded.filter((item) => item.reason === 'already_owned').length
  const unavailableCount = excluded.length - ownedCount

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link to="/cart" className="text-sm text-secondary hover:underline">Back to cart</Link>
      <h1 className="mt-4 font-serif text-4xl text-primary">Order summary</h1>
      {excluded.length > 0 && (
        <div className="mt-4 rounded-lg border border-border bg-surface px-4 py-3 text-sm">
          <p className="font-medium">Left out of this order</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-secondary">
            {ownedCount > 0 && (
              <li>You already own {ownedCount} {ownedCount === 1 ? 'book' : 'books'}.</li>
            )}
            {unavailableCount > 0 && (
              <li>
                {unavailableCount} {unavailableCount === 1 ? 'book was' : 'books were'} unavailable at checkout.
              </li>
            )}
          </ul>
        </div>
      )}
      {orderId ? (
        <CheckoutSummary key={orderId} orderId={orderId} />
      ) : (
        <p role="alert" className="mt-6">Could not load this order.</p>
      )}
    </div>
  )
}

export default CheckoutPage
