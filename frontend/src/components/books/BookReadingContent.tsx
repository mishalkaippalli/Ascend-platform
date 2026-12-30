import { Headphones } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useChapterTextPosition } from '../../hooks/useChapterTextPosition'
import type { BookChapterDetails } from '../../types/bookChapter'
import type { ChapterFormat } from './ChapterFormatSwitcher'

interface BookReadingContentProps {
  chapter: BookChapterDetails
  format: ChapterFormat
  onRetryMedia: () => void
}

const textSizes = [
  { label: 'Small', className: 'text-base/7' },
  { label: 'Standard', className: 'text-lg/8' },
  { label: 'Large', className: 'text-xl/9' },
] as const

const playbackSpeeds = [0.75, 1, 1.25, 1.5, 2]

function ChapterText({ chapter, textClassName }: {
  chapter: BookChapterDetails
  textClassName: string
}) {
  const { savedParagraphIndex, trackParagraph } = useChapterTextPosition(chapter.bookId, chapter.chapterNumber)
  // Match the backend's blank-line paragraph boundaries and keep single line breaks.
  const paragraphs = chapter.readingContent.split(/\r?\n[\t ]*\r?\n/).filter((part) => part.trim())
  const content = useRef<HTMLDivElement>(null)
  const resumeScrollY = useRef<number | null>(null)
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null)
  const recordParagraph = useEffectEvent(trackParagraph)
  const canResume = savedParagraphIndex !== null && savedParagraphIndex >= 0 && savedParagraphIndex < paragraphs.length

  useEffect(() => {
    let frame = 0
    function onScroll() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (resumeScrollY.current === window.scrollY) return
        resumeScrollY.current = null
        const container = content.current
        if (!container) return

        const readingLine = window.innerHeight * 0.25
        const bounds = container.getBoundingClientRect()
        if (bounds.top > readingLine || bounds.bottom <= readingLine) return

        const index = Array.from(container.children).findIndex(
          (paragraph) => paragraph.getBoundingClientRect().bottom > readingLine,
        )
        if (index >= 0) recordParagraph(index)
      })
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
      clearTimeout(highlightTimer.current)
    }
  }, [])

  function continueReading() {
    if (savedParagraphIndex === null) return
    const paragraph = content.current?.children.item(savedParagraphIndex)
    if (!(paragraph instanceof HTMLElement)) return

    paragraph.focus({ preventScroll: true })
    paragraph.scrollIntoView({ block: 'center', behavior: 'instant' })
    resumeScrollY.current = window.scrollY
    trackParagraph(savedParagraphIndex)
    setHighlightedIndex(savedParagraphIndex)
    clearTimeout(highlightTimer.current)
    highlightTimer.current = setTimeout(() => setHighlightedIndex(null), 1800)
  }

  return (
    <div className={`mx-auto max-w-[68ch] text-primary ${textClassName}`}>
      {canResume && (
        <button
          type="button"
          className="mb-6 min-h-11 rounded-lg border border-accent bg-accent-soft px-3 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-accent"
          onClick={continueReading}
        >
          Continue here
        </button>
      )}
      <div ref={content} className="space-y-5 whitespace-pre-wrap wrap-break-word">
        {paragraphs.map((paragraph, index) => (
          <p
            key={index}
            tabIndex={-1}
            className={highlightedIndex === index ? 'rounded bg-accent-soft' : undefined}
          >
            {paragraph}
          </p>
        ))}
      </div>
    </div>
  )
}

export default function BookReadingContent({
  chapter,
  format,
  onRetryMedia,
}: BookReadingContentProps) {
  const [textSize, setTextSize] = useState<(typeof textSizes)[number]>(textSizes[1])
  const [playbackSpeed, setPlaybackSpeed] = useState(1)
  const [failedMediaUrl, setFailedMediaUrl] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const media = format === 'text' ? null : chapter.media[format]
  const mediaFailed = media !== null && media.url === failedMediaUrl

  function changePlaybackSpeed(speed: number) {
    setPlaybackSpeed(speed)
    if (audioRef.current) audioRef.current.playbackRate = speed
  }

  return (
    <section
      key={`${chapter.id}-${format}`}
      aria-label={`${chapter.title} content`}
      className="min-w-0 opacity-100 motion-safe:transition-opacity motion-safe:duration-200 motion-safe:starting:opacity-0"
    >
      {format === 'text' && (
        <div className="rounded-2xl border border-border bg-surface px-5 py-6 sm:px-10 sm:py-10">
          <div role="group" aria-label="Text size" className="mx-auto mb-7 flex max-w-[68ch] flex-wrap items-center gap-2">
            <span className="mr-1 text-sm text-secondary">Text size</span>
            {textSizes.map((size) => (
              <button
                key={size.label}
                type="button"
                aria-pressed={textSize.label === size.label}
                onClick={() => setTextSize(size)}
                className="min-h-11 rounded-lg border border-border px-3 text-sm text-secondary hover:text-primary focus-visible:ring-2 focus-visible:ring-accent aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-primary motion-safe:transition-colors"
              >
                {size.label}
              </button>
            ))}
          </div>
          <ChapterText chapter={chapter} textClassName={textSize.className} />
        </div>
      )}

      {format !== 'text' && !media && (
        <p role="status" className="rounded-xl border border-border bg-surface p-5 text-sm text-secondary">
          This format is unavailable for this chapter.
        </p>
      )}

      {media && mediaFailed && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5">
          <p role="alert" className="text-sm text-error">Could not load this media.</p>
          <button
            type="button"
            onClick={() => {
              setFailedMediaUrl(null)
              onRetryMedia()
            }}
            className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium hover:bg-background focus-visible:ring-2 focus-visible:ring-accent"
          >
            Try again
          </button>
        </div>
      )}

      {format === 'audio' && media && !mediaFailed && (
        <div className="rounded-2xl border border-border bg-surface p-5 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent-soft text-primary">
              <Headphones aria-hidden="true" size={23} />
            </span>
            <p className="min-w-0 flex-1 wrap-break-word font-medium">{chapter.title}</p>
            <label className="flex items-center gap-2 text-sm text-secondary">
              Speed
              <select
                value={playbackSpeed}
                onChange={(event) => changePlaybackSpeed(Number(event.target.value))}
                className="min-h-11 rounded-lg border border-border bg-background px-2 text-primary focus-visible:ring-2 focus-visible:ring-accent"
              >
                {playbackSpeeds.map((speed) => (
                  <option key={speed} value={speed}>{speed}×</option>
                ))}
              </select>
            </label>
          </div>
          <audio
            ref={audioRef}
            aria-label={`${chapter.title} audio`}
            className="block w-full"
            controls
            preload="metadata"
            src={media.url}
            onLoadedMetadata={(event) => { event.currentTarget.playbackRate = playbackSpeed }}
            onError={() => setFailedMediaUrl(media.url)}
          />
        </div>
      )}

      {format === 'video' && media && !mediaFailed && (
        <video
          aria-label={`${chapter.title} video`}
          className="block aspect-video max-h-[75vh] w-full rounded-2xl bg-black object-contain"
          controls
          playsInline
          preload="metadata"
          src={media.url}
          onError={() => setFailedMediaUrl(media.url)}
        />
      )}
    </section>
  )
}
