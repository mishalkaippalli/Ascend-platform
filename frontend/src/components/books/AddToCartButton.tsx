import { ShoppingCart } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import { addCartBook } from '../../services/user/cartService'
import { GuestAccountDialog } from '../user/GuestAccountDialog'
import { notifyBookAdded } from '../user/storeFeedback'

interface AddToCartButtonProps {
  bookId: string
  catalogSearch?: string
  variant?: 'default' | 'compact'
  bookTitle?: string
}

const baseActionClassName = 'inline-flex min-h-11 items-center rounded-lg bg-primary font-medium text-background transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60'

export function AddToCartButton({
  bookId,
  catalogSearch,
  variant = 'default',
  bookTitle,
}: AddToCartButtonProps) {
  const { user, isLoading } = useAuth()
  const guestDialog = useRef<HTMLDialogElement>(null)
  const [status, setStatus] = useState<'idle' | 'adding' | 'added' | 'error'>('idle')

  if (isLoading || (user && user.role !== 'user')) return null

  const size = variant === 'compact'
    ? 'gap-1.5 px-2.5 text-xs'
    : 'gap-2 px-4 text-sm'
  const actionClassName = `${baseActionClassName} ${size}`
  const iconSize = variant === 'compact' ? 15 : 18
  const label = status === 'adding' ? 'Adding…' : 'Add to cart'

  async function handleAdd() {
    if (!user) {
      guestDialog.current?.showModal()
      return
    }

    if (status === 'adding') return

    setStatus('adding')
    try {
      await addCartBook(bookId)
      notifyBookAdded('cart', user.id)
      setStatus('added')
    } catch {
      setStatus('error')
    }
  }

  if (user && status === 'added') {
    return (
      <Link
        to="/cart"
        className={actionClassName}
        aria-label={bookTitle ? `View cart: ${bookTitle} added` : undefined}
      >
        <ShoppingCart aria-hidden="true" size={iconSize} />
        View cart
      </Link>
    )
  }

  return (
    <>
      <button
        type="button"
        className={actionClassName}
        aria-label={bookTitle ? `${label}: ${bookTitle}` : undefined}
        aria-haspopup={!user ? 'dialog' : undefined}
        aria-busy={status === 'adding'}
        disabled={status === 'adding'}
        onClick={() => void handleAdd()}
      >
        <ShoppingCart aria-hidden="true" size={iconSize} />
        {label}
      </button>
      {status === 'error' && (
        <p role="alert" className="basis-full text-sm text-error">Could not add this book to your cart. Try again.</p>
      )}
      {!user && (
        <GuestAccountDialog
          dialogRef={guestDialog}
          action="cart"
          loginState={catalogSearch === undefined ? undefined : { fromCatalog: true, catalogSearch }}
        />
      )}
    </>
  )
}
