import { useEffect, useRef, useState } from 'react'
import {
  getReadingProgress,
  markChapterComplete,
  unmarkChapterComplete,
} from '../services/user/readingProgressService'
import type { ReadingProgress } from '../types/readingProgress'

type ReadingProgressState =
  | { status: 'loading' }
  | { status: 'ready'; progress: ReadingProgress }
  | { status: 'error' }

export function useReadingProgress(bookId: string) {
  const [state, setState] = useState<ReadingProgressState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [savingChapterNumber, setSavingChapterNumber] = useState<number | null>(null)
  const [failedChapterNumber, setFailedChapterNumber] = useState<number | null>(null)
  const saveRequest = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    getReadingProgress(bookId, controller.signal)
      .then((progress) => {
        if (!controller.signal.aborted) setState({ status: 'ready', progress })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' })
      })

    return () => {
      controller.abort()
      saveRequest.current?.abort()
      saveRequest.current = null
    }
  }, [bookId, attempt])

  function retryLoad() {
    if (state.status !== 'error') return
    setState({ status: 'loading' })
    setAttempt((count) => count + 1)
  }

  async function setChapterCompletion(chapterNumber: number, completed: boolean) {
    if (
      state.status !== 'ready' ||
      saveRequest.current ||
      state.progress.completedChapterNumbers.includes(chapterNumber) === completed
    ) return

    const controller = new AbortController()
    saveRequest.current = controller
    setSavingChapterNumber(chapterNumber)
    setFailedChapterNumber(null)

    try {
      const saveCompletion = completed ? markChapterComplete : unmarkChapterComplete
      const progress = await saveCompletion(bookId, chapterNumber, controller.signal)
      if (!controller.signal.aborted) setState({ status: 'ready', progress })
    } catch {
      if (!controller.signal.aborted) setFailedChapterNumber(chapterNumber)
    } finally {
      if (saveRequest.current === controller) {
        saveRequest.current = null
        setSavingChapterNumber(null)
      }
    }
  }

  return {
    state,
    savingChapterNumber,
    failedChapterNumber,
    retryLoad,
    completeChapter: (chapterNumber: number) => setChapterCompletion(chapterNumber, true),
    uncompleteChapter: (chapterNumber: number) => setChapterCompletion(chapterNumber, false),
  }
}
