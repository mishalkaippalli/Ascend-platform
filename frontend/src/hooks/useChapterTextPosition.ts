import { useEffect, useRef, useState } from 'react'
import { getChapterTextPosition, saveChapterTextPosition } from '../services/user/readingProgressService'

const SAVE_DELAY_MS = 600
const chapterSaves = new Map<string, Promise<void>>()

export function useChapterTextPosition(bookId: string, chapterNumber: number) {
  const chapterKey = JSON.stringify([bookId, chapterNumber])
  const [marker, setMarker] = useState<{ chapterKey: string; paragraphIndex: number | null } | null>(null)
  const trackPosition = useRef<(paragraphIndex: number) => void>(() => {})

  useEffect(() => {
    const loadRequest = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let pendingIndex: number | null = null
    let latestIndex: number | null = null

    const previousSave = chapterSaves.get(chapterKey) ?? Promise.resolve()
    void previousSave.then(async () => {
      if (loadRequest.signal.aborted) return
      const { paragraphIndex } = await getChapterTextPosition(bookId, chapterNumber, loadRequest.signal)
      if (!loadRequest.signal.aborted) setMarker({ chapterKey, paragraphIndex })
    }).catch(() => {})

    function flushPosition() {
      clearTimeout(timer)
      const paragraphIndex = pendingIndex
      if (paragraphIndex === null) return
      pendingIndex = null

      // A save from a previous visit to this chapter must finish first.
      const previous = chapterSaves.get(chapterKey) ?? Promise.resolve()
      const next = previous.then(() => saveChapterTextPosition(bookId, chapterNumber, paragraphIndex))
        .catch(() => {
          if (latestIndex === paragraphIndex) latestIndex = null
        })
        .finally(() => {
          if (chapterSaves.get(chapterKey) === next) chapterSaves.delete(chapterKey)
        })
      chapterSaves.set(chapterKey, next)
    }

    trackPosition.current = (paragraphIndex) => {
      if (latestIndex === paragraphIndex) return
      latestIndex = paragraphIndex
      pendingIndex = paragraphIndex
      clearTimeout(timer)
      timer = setTimeout(flushPosition, SAVE_DELAY_MS)
    }

    return () => {
      loadRequest.abort()
      flushPosition()
      trackPosition.current = () => {}
    }
  }, [bookId, chapterNumber, chapterKey])

  return {
    savedParagraphIndex: marker?.chapterKey === chapterKey ? marker.paragraphIndex : null,
    trackParagraph: (paragraphIndex: number) => trackPosition.current(paragraphIndex),
  }
}
