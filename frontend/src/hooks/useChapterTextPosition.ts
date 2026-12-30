import { useEffect, useRef, useState } from 'react'
import { getChapterTextPosition, saveChapterTextPosition } from '../services/user/readingProgressService'

const SAVE_DELAY_MS = 600
const chapterSaves = new Map<string, Promise<void>>()

export function useChapterTextPosition(bookId: string, chapterNumber: number) {
  const chapterKey = JSON.stringify([bookId, chapterNumber])
  const [marker, setMarker] = useState<{ chapterKey: string; paragraphIndex: number | null; characterOffset: number } | null>(null)
  const trackPosition = useRef<(paragraphIndex: number, characterOffset?: number) => void>(() => {})
  const saveImmediately = useRef<(paragraphIndex: number, characterOffset?: number) => void>(() => {})
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [loadResult, setLoadResult] = useState<{ chapterKey: string; status: 'ready' | 'error' } | null>(null)
  const [saveResult, setSaveResult] = useState<{ chapterKey: string; status: 'saving' | 'saved' | 'error' } | null>(null)

  useEffect(() => {
    const loadRequest = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let pendingIndex: number | null = null
    let latestIndex: string | null = null
    let pendingOffset = 0

    const previousSave = chapterSaves.get(chapterKey) ?? Promise.resolve()
    void previousSave.then(async () => {
      if (loadRequest.signal.aborted) return
      const { paragraphIndex, characterOffset = 0 } = await getChapterTextPosition(bookId, chapterNumber, loadRequest.signal)
      if (!loadRequest.signal.aborted) {
        setMarker({ chapterKey, paragraphIndex, characterOffset })
        setLoadResult({ chapterKey, status: 'ready' })
      }
    }).catch(() => {
      if (!loadRequest.signal.aborted) setLoadResult({ chapterKey, status: 'error' })
    })

    function flushPosition() {
      clearTimeout(timer)
      const paragraphIndex = pendingIndex
      if (paragraphIndex === null) return
      pendingIndex = null
      const characterOffset = pendingOffset
      const positionKey = paragraphIndex + ':' + characterOffset
      if (!loadRequest.signal.aborted) setSaveResult({ chapterKey, status: 'saving' })

      // A save from a previous visit to this chapter must finish first.
      const previous = chapterSaves.get(chapterKey) ?? Promise.resolve()
      const next = previous.then(() => saveChapterTextPosition(bookId, chapterNumber, paragraphIndex, undefined, characterOffset))
        .then(() => {
          if (!loadRequest.signal.aborted && latestIndex === positionKey) {
            setMarker({ chapterKey, paragraphIndex, characterOffset })
            setSaveResult({ chapterKey, status: 'saved' })
          }
        })
        .catch(() => {
          if (latestIndex === positionKey) {
            latestIndex = null
            if (!loadRequest.signal.aborted) setSaveResult({ chapterKey, status: 'error' })
          }
        })
        .finally(() => {
          if (chapterSaves.get(chapterKey) === next) chapterSaves.delete(chapterKey)
        })
      chapterSaves.set(chapterKey, next)
    }

    trackPosition.current = (paragraphIndex, characterOffset = 0) => {
      const positionKey = paragraphIndex + ':' + characterOffset
      if (latestIndex === positionKey) return
      latestIndex = positionKey
      pendingOffset = characterOffset
      pendingIndex = paragraphIndex
      clearTimeout(timer)
      timer = setTimeout(flushPosition, SAVE_DELAY_MS)
    }

    saveImmediately.current = (paragraphIndex, characterOffset = 0) => {
      latestIndex = paragraphIndex + ':' + characterOffset
      pendingOffset = characterOffset
      pendingIndex = paragraphIndex
      flushPosition()
    }

    return () => {
      loadRequest.abort()
      flushPosition()
      trackPosition.current = () => {}
      saveImmediately.current = () => {}
    }
  }, [bookId, chapterNumber, chapterKey, loadAttempt])

  return {
    savedParagraphIndex: marker?.chapterKey === chapterKey ? marker.paragraphIndex : null,
    savedCharacterOffset: marker?.chapterKey === chapterKey ? marker.characterOffset : 0,
    trackParagraph: (paragraphIndex: number, characterOffset = 0) => trackPosition.current(paragraphIndex, characterOffset),
    saveParagraph: (paragraphIndex: number, characterOffset = 0) => saveImmediately.current(paragraphIndex, characterOffset),
    loadStatus: loadResult?.chapterKey === chapterKey ? loadResult.status : 'loading',
    saveStatus: saveResult?.chapterKey === chapterKey ? saveResult.status : 'idle',
    retryLoad: () => {
      setLoadResult(null)
      setLoadAttempt((attempt) => attempt + 1)
    },
  }
}
