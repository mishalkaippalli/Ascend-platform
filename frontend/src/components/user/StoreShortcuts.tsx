import { Check, Heart, ShoppingCart } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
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
      <NavLink
        to={`/${destination}`}
        end
        aria-label={label}
        title={label}
        className={`relative inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-accent aria-[current=page]:bg-primary aria-[current=page]:text-background ${added ? 'bg-accent-soft text-accent ring-2 ring-accent' : 'text-secondary hover:bg-surface hover:text-primary'}`}
      >
        {({ isActive }) => (
          <>
            <Icon aria-hidden="true" size={21} />
            {isActive && <span className="hidden lg:inline">{label}</span>}
            {added && <Check aria-hidden="true" size={14} className="absolute -right-1 -top-1 rounded-full bg-primary text-background motion-safe:animate-bounce" />}
          </>
        )}
      </NavLink>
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
