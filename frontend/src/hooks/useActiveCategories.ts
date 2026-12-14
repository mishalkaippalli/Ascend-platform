import { useEffect, useState } from 'react'
import { getCategories } from '../services/categoryService'
import type { PublicCategory } from '../types/category'

type CategoryState =
  | { status: 'loading' }
  | { status: 'ready'; categories: PublicCategory[] }
  | { status: 'error' }

export function useActiveCategories(enabled = true) {
  const [state, setState] = useState<CategoryState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()

    getCategories(controller.signal)
      .then((categories) => {
        if (!controller.signal.aborted) setState({ status: 'ready', categories })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' })
      })

    return () => controller.abort()
  }, [enabled, attempt])

  function retry() {
    setState({ status: 'loading' })
    setAttempt((count) => count + 1)
  }

  return { state, retry }
}
