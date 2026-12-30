import { useEffect, useRef, useState } from 'react'
import { getChapterMediaPosition, saveChapterMediaPosition } from '../services/user/readingProgressService'
import type { ChapterMediaType } from '../types/chapterAsset'

const SAVE_INTERVAL_MS = 10_000
const mediaSaves = new Map<string, Promise<void>>()

export function useChapterMediaPosition(
  bookId: string,
  chapterNumber: number,
  mediaType: ChapterMediaType,
  mediaUrl: string,
) {
  const mediaRef = useRef<HTMLMediaElement | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const player = mediaRef.current
    if (!player) return
    const controller = new AbortController()
    const key = JSON.stringify([bookId, chapterNumber, mediaType])
    let disposed = false
    let loaded = false
    let restored = false
    let userStarted = false
    let savedSeconds: number | null = null
    let lastQueuedSeconds: number | null = null
    let lastSaveAt = Date.now()

    function restore() {
      if (!player || !loaded || restored || player.readyState < 1) return
      restored = true
      if (userStarted || savedSeconds === null || !Number.isFinite(player.duration)) return
      if (savedSeconds >= 0 && savedSeconds < player.duration) player.currentTime = savedSeconds
    }

    function save() {
      if (!player || !loaded || !userStarted || !Number.isFinite(player.duration)) return
      const seconds = player.ended ? 0 : Math.min(player.currentTime, player.duration)
      if (!Number.isFinite(seconds) || seconds < 0 || seconds === lastQueuedSeconds) return
      lastQueuedSeconds = seconds
      lastSaveAt = Date.now()
      const previous = mediaSaves.get(key) ?? Promise.resolve()
      const next = previous
        .then(() => saveChapterMediaPosition(bookId, chapterNumber, mediaType, seconds))
        .then(() => { if (!disposed) setError(null) })
        .catch(() => {
          if (lastQueuedSeconds === seconds) lastQueuedSeconds = null
          if (!disposed) setError('Could not save your playback position.')
        })
        .finally(() => { if (mediaSaves.get(key) === next) mediaSaves.delete(key) })
      mediaSaves.set(key, next)
    }

    function onPlay() { userStarted = true }
    function onTimeUpdate() {
      if (!player?.paused && Date.now() - lastSaveAt >= SAVE_INTERVAL_MS) save()
    }
    function onVisibilityChange() { if (document.hidden) save() }

    player.addEventListener('loadedmetadata', restore)
    player.addEventListener('play', onPlay)
    player.addEventListener('timeupdate', onTimeUpdate)
    player.addEventListener('pause', save)
    player.addEventListener('ended', save)
    document.addEventListener('visibilitychange', onVisibilityChange)

    const previous = mediaSaves.get(key) ?? Promise.resolve()
    void previous.then(async () => {
      if (disposed) return
      const position = await getChapterMediaPosition(bookId, chapterNumber, mediaType, controller.signal)
      if (disposed) return
      savedSeconds = position.seconds
      loaded = true
      restore()
    }).catch(() => {
      if (!disposed) {
        loaded = true
        setError('Could not load your saved playback position.')
      }
    })

    return () => {
      disposed = true
      controller.abort()
      save()
      player.removeEventListener('loadedmetadata', restore)
      player.removeEventListener('play', onPlay)
      player.removeEventListener('timeupdate', onTimeUpdate)
      player.removeEventListener('pause', save)
      player.removeEventListener('ended', save)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [bookId, chapterNumber, mediaType, mediaUrl])

  return { mediaRef, error }
}
