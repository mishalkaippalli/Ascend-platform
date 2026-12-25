import { Check, Heart, ShoppingCart } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { onBookAdded } from './storeFeedback'

const shortcuts = [
  { destination: 'wishlist', label: 'Wishlist', Icon: Heart },
  { destination: 'cart', label: 'Cart', Icon: ShoppingCart },
] as const

function StoreShortcut({ shortcut, userId }: {
  shortcut: typeof shortcuts[number]
  userId: string
}) {
  const { destination, label, Icon } = shortcut
  const [added, setAdded] = useState(false)

  useEffect(() => {
    let timer: number | undefined
    const unsubscribe = onBookAdded(destination, userId, () => {
      setAdded(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setAdded(false), 2000)
    })
    return () => {
      unsubscribe()
      window.clearTimeout(timer)
    }
  }, [destination, userId])

  return (
    <>
      <Link
        to={`/${destination}`}
        aria-label={label}
        title={label}
        className={`relative grid size-10 place-items-center rounded-lg focus-visible:ring-2 focus-visible:ring-accent ${added ? 'bg-accent-soft text-accent ring-2 ring-accent' : 'text-secondary hover:bg-surface hover:text-primary'}`}
      >
        <Icon aria-hidden="true" size={21} />
        {added && <Check aria-hidden="true" size={14} className="absolute -right-1 -top-1 rounded-full bg-primary text-background motion-safe:animate-bounce" />}
      </Link>
      <span role="status" className="sr-only">{added && `Book added to your ${destination}.`}</span>
    </>
  )
}

export default function StoreShortcuts({ userId }: { userId: string }) {
  return (
    <nav aria-label="Reader shortcuts" className="flex shrink-0 items-center gap-1">
      {shortcuts.map(shortcut => (
        <StoreShortcut key={`${userId}-${shortcut.destination}`} shortcut={shortcut} userId={userId} />
      ))}
    </nav>
  )
}
