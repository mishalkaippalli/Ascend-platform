import { useEffect, useRef, useState } from 'react'
import useAuth from './useAuth'
import { notifyBookAdded } from '../components/user/storeFeedback'
import {
  getWishlistStatus,
  removeWishlistBook,
  saveWishlistBook,
} from '../services/user/wishlistService'

interface WishlistStatusState {
  userId: string
  bookIdsKey: string
  savedBookIds: ReadonlySet<string>
  error: string | null
}

interface WishlistBookAction {
  saved: boolean
  status: 'idle' | 'pending' | 'success' | 'error'
}

export function useWishlistStatus(bookIds: readonly string[]) {
  const { user } = useAuth()
  const userId = user?.role === 'user' ? user.id : undefined
  const bookIdsKey = bookIds.join(',')
  const [result, setResult] = useState<WishlistStatusState | null>(null)
  const [bookActions, setBookActions] = useState<ReadonlyMap<string, WishlistBookAction>>(
    () => new Map(),
  )
  const inFlight = useRef(new Set<string>())

  useEffect(() => {
    if (!userId || !bookIdsKey) return

    const controller = new AbortController()

    getWishlistStatus(bookIdsKey.split(','), controller.signal)
      .then(({ savedBookIds }) => {
        if (controller.signal.aborted) return
        setResult({ userId, bookIdsKey, savedBookIds: new Set(savedBookIds), error: null })
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setResult({
          userId,
          bookIdsKey,
          savedBookIds: new Set(),
          error: 'Could not load wishlist status.',
        })
      })

    return () => controller.abort()
  }, [userId, bookIdsKey])

  const current = result?.userId === userId && result?.bookIdsKey === bookIdsKey
    ? result
    : null

  function getBookAction(bookId: string): WishlistBookAction {
    const action = userId ? bookActions.get(`${userId}:${bookId}`) : undefined
    return action ?? { saved: current?.savedBookIds.has(bookId) ?? false, status: 'idle' }
  }

  function recordBookAction(key: string, action: WishlistBookAction) {
    setBookActions((previous) => new Map(previous).set(key, action))
  }

  async function toggleBook(bookId: string) {
    if (!userId || !current || current.error || !bookIds.includes(bookId)) return

    const key = `${userId}:${bookId}`
    if (inFlight.current.has(key)) return

    const { saved } = getBookAction(bookId)
    inFlight.current.add(key)
    recordBookAction(key, { saved, status: 'pending' })

    try {
      if (saved) {
        await removeWishlistBook(bookId)
      } else {
        await saveWishlistBook(bookId)
        notifyBookAdded('wishlist', userId)
      }
      recordBookAction(key, { saved: !saved, status: 'success' })
    } catch {
      recordBookAction(key, { saved, status: 'error' })
    } finally {
      inFlight.current.delete(key)
    }
  }

  return {
    getBookAction,
    toggleBook,
    isLoading: Boolean(userId && bookIdsKey && !current),
    error: current?.error ?? null,
  }
}
