import { Heart } from 'lucide-react'

interface WishlistButtonProps {
  bookTitle: string
  saved: boolean
  pending?: boolean
  variant?: 'icon' | 'labeled'
  opensAccountDialog?: boolean
  onClick: () => void
}

export function WishlistButton({
  bookTitle,
  saved,
  pending = false,
  variant = 'icon',
  opensAccountDialog = false,
  onClick,
}: WishlistButtonProps) {
  const label = saved ? 'Remove from wishlist' : 'Add to wishlist'
  const size = variant === 'icon' ? 'size-11' : 'min-h-11 gap-2 px-4'

  return (
    <button
      type="button"
      aria-label={`${label}: ${bookTitle}`}
      aria-haspopup={opensAccountDialog ? 'dialog' : undefined}
      aria-busy={pending}
      title={label}
      disabled={pending}
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-lg border border-border bg-surface text-sm font-medium transition hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60 ${size} ${saved ? 'text-accent' : 'text-primary'}`}
    >
      <Heart
        size={18}
        aria-hidden="true"
        className={saved ? 'fill-current' : undefined}
      />
      {variant === 'labeled' && label}
    </button>
  )
}
