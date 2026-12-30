import { Bookmark, Headphones, Maximize, Minimize, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useChapterTextPosition } from '../../hooks/useChapterTextPosition'
import { useChapterMediaPosition } from '../../hooks/useChapterMediaPosition'
import type { BookChapterDetails } from '../../types/bookChapter'
import type { ChapterFormat } from './ChapterFormatSwitcher'

interface BookReadingContentProps {
  chapter: BookChapterDetails
  format: ChapterFormat
  onRetryMedia: () => void
  completionAction?: ReactNode
}

const textSizes = [
  { label: 'Small', className: 'text-base/7' },
  { label: 'Standard', className: 'text-lg/8' },
  { label: 'Large', className: 'text-xl/9' },
] as const

const playbackSpeeds = [0.75, 1, 1.25, 1.5, 2]
const PAGE_GAP = 40

function ChapterText({ chapter, textClassName, textSizeControls, completionAction }: {
  chapter: BookChapterDetails
  textClassName: string
  textSizeControls: ReactNode
  completionAction?: ReactNode
}) {

  const { savedParagraphIndex, savedCharacterOffset, saveParagraph, loadStatus, saveStatus, retryLoad } =
    useChapterTextPosition(chapter.bookId, chapter.chapterNumber)
  const paragraphs = chapter.readingContent.split(/\r?\n[\t ]*\r?\n/).filter((part) => part.trim())
  const viewport = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const anchor = useRef({paragraphIndex: 0, characterOffset: 0})
  const reader = useRef<HTMLDivElement>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [fullscreenError, setFullscreenError] = useState(false)

  useEffect(() => {
    function syncFullscreen() { setFullscreen(document.fullscreenElement === reader.current) }
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [])

  async function toggleFullscreen() {
    setFullscreenError(false)
    try {
      if (document.fullscreenElement === reader.current) await document.exitFullscreen()
      else await reader.current?.requestFullscreen()
    } catch {
      setFullscreenError(true)
    }
  }
  const [pagination, setPagination] = useState({ page: 0, total: 1 })
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null)
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const canResume = savedParagraphIndex !== null && savedParagraphIndex >= 0 && savedParagraphIndex < paragraphs.length
  const buttonClass = 'min-h-10 rounded-lg border border-border px-2.5 text-xs font-medium hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 disabled:cursor-not-allowed'

  useEffect(() => {
    const frame = viewport.current
    const text = content.current
    if (!frame || !text) return
    let disposed = false
    function measure() {
      if (disposed || !frame || !text || !frame.clientWidth) return
      frame.scrollLeft = 0
      text.style.columnWidth = frame.clientWidth + 'px'
      const total = Math.max(1, Math.round((text.scrollWidth + PAGE_GAP) / (frame.clientWidth + PAGE_GAP)))
      const paragraph = text.children.item(anchor.current.paragraphIndex)
      const node = paragraph?.firstChild
      const range = document.createRange()
      if (node) {
        const offset = Math.min(anchor.current.characterOffset, Math.max(0, (node.textContent?.length ?? 1) - 1))
        range.setStart(node, offset)
        range.setEnd(node, offset + 1)
      }
      const left = (node ? range.getBoundingClientRect().left : paragraph?.getClientRects()[0]?.left) ?? text.getBoundingClientRect().left
      const page = Math.max(0, Math.min(total - 1, Math.floor((left - text.getBoundingClientRect().left + 1) / (frame.clientWidth + PAGE_GAP))))
      frame.scrollLeft = page * (frame.clientWidth + PAGE_GAP)
      setPagination({page, total})
    }
    const observer = new ResizeObserver(measure)
    observer.observe(frame)
    measure()
    void document.fonts.ready.then(measure)
    return () => { disposed = true; observer.disconnect(); clearTimeout(highlightTimer.current) }
  }, [textClassName, chapter.readingContent])


  function currentPosition() {
    const frame = viewport.current
    const text = content.current
    if (!frame || !text) return {paragraphIndex: 0, characterOffset: 0}
    const bounds = frame.getBoundingClientRect()
    const elements = Array.from(text.children)
    const paragraphIndex = Math.max(0, elements.findIndex(paragraph =>
      Array.from(paragraph.getClientRects()).some(rect => rect.right > bounds.left + 1 && rect.left < bounds.right - 1),
    ))
    const node = elements[paragraphIndex]?.firstChild
    if (!node) return {paragraphIndex, characterOffset: 0}
    const range = document.createRange()
    let low = 0
    let high = node.textContent?.length ?? 0
    while (low < high) {
      const middle = Math.floor((low + high) / 2)
      range.setStart(node, middle)
      range.setEnd(node, middle + 1)
      if (range.getBoundingClientRect().right <= bounds.left + 1) low = middle + 1
      else high = middle
    }
    return {paragraphIndex, characterOffset: low}
  }

  function saveCurrentPosition() {
    const position = currentPosition()
    saveParagraph(position.paragraphIndex, position.characterOffset)
  }

  function goToPage(page: number) {
    const frame = viewport.current
    if (!frame) return
    const next = Math.max(0, Math.min(pagination.total - 1, page))
    frame.scrollLeft = next * (frame.clientWidth + PAGE_GAP)
    anchor.current = currentPosition()
    setPagination(current => ({...current, page: next}))
  }

  function continueReading() {
    const frame = viewport.current
    const text = content.current
    if (!frame || !text || !canResume || savedParagraphIndex === null) return
    const paragraph = text.children.item(savedParagraphIndex)
    if (!(paragraph instanceof HTMLElement)) return
    const node = paragraph.firstChild
    if (!node) return
    const offset = Math.min(savedCharacterOffset, Math.max(0, (node.textContent?.length ?? 1) - 1))
    const range = document.createRange()
    range.setStart(node, offset)
    range.setEnd(node, offset + 1)
    const rect = range.getBoundingClientRect()
    if (!rect) return
    const page = Math.max(0, Math.min(pagination.total - 1,
      Math.floor((rect.left - text.getBoundingClientRect().left + 1) / (frame.clientWidth + PAGE_GAP))))
    frame.scrollLeft = page * (frame.clientWidth + PAGE_GAP)
    anchor.current = {paragraphIndex: savedParagraphIndex, characterOffset: savedCharacterOffset}
    setPagination(current => ({...current, page}))
    paragraph.focus({preventScroll: true})
    setHighlightedIndex(savedParagraphIndex)
    clearTimeout(highlightTimer.current)
    highlightTimer.current = setTimeout(() => setHighlightedIndex(null), 1800)
  }

  return (
    <div
      ref={reader}
      className={`mx-auto w-full bg-surface text-primary fullscreen:h-dvh fullscreen:w-screen fullscreen:max-w-none fullscreen:px-4 fullscreen:py-3 sm:fullscreen:px-12 ${textClassName}`}
      style={fullscreen ? { display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr) auto auto', height: '100dvh', overflow: 'hidden', boxSizing: 'border-box' } : undefined}
    >
      <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        {textSizeControls}
        <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1.5 text-xs">
        {canResume && (
          <button type="button" aria-label="Continue where you left off" title="Continue where you left off" className={`${buttonClass} inline-flex items-center gap-2 whitespace-nowrap`} onClick={continueReading}>
            <RotateCcw aria-hidden="true" size={16} /> Continue where you left off
          </button>
        )}
        <button
          type="button"
          className={`${buttonClass} inline-flex items-center gap-2 border-accent bg-accent-soft`}
          disabled={saveStatus === 'saving'}
          onClick={saveCurrentPosition}
        >
          <Bookmark aria-hidden="true" size={16} /> Save my place
        </button>
        <button
          type="button"
          aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-border hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-accent"
          onClick={() => void toggleFullscreen()}
        >
          {fullscreen ? <Minimize aria-hidden="true" size={16} /> : <Maximize aria-hidden="true" size={16} />}
        </button>
        </div>
        {fullscreenError && <span role="alert" className="w-full text-right text-error">Fullscreen could not open in this browser.</span>}
        <span role="status" className="w-full text-right text-xs text-secondary">
          {loadStatus === 'loading' ? 'Loading saved place…' : saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? 'Place saved' : ''}
        </span>
        {loadStatus === 'error' && (
          <div className="flex flex-wrap items-center gap-2">
            <span role="alert" className="text-error">Could not load your saved place.</span>
            <button type="button" className={buttonClass} onClick={retryLoad}>Retry loading</button>
          </div>
        )}
        {saveStatus === 'error' && <span role="alert" className="text-error">Could not save your place. Select Save my place to retry.</span>}
      </div>
      <div className={`${fullscreen ? 'grid min-h-0 grid-rows-[minmax(0,1fr)]' : ''} rounded-2xl border border-border bg-surface p-4 shadow-sm ring-1 ring-border/30 sm:p-7`}>
      <div ref={viewport} className={`${fullscreen ? "h-full min-h-0" : "h-[55dvh] min-h-64"} overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-surface`} role="region" aria-label="Chapter text" tabIndex={0}
        onKeyDown={event => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault()
            goToPage(pagination.page + (event.key === 'ArrowRight' ? 1 : -1))
          }
        }}
      >
        <div ref={content} className="h-full whitespace-pre-wrap wrap-break-word" style={{columnGap: PAGE_GAP, columnFill: 'auto'}}>
          {paragraphs.map((paragraph, index) => (
            <p key={index} tabIndex={-1} className={`mb-5 ${highlightedIndex === index ? 'rounded bg-accent-soft' : ''}`}>{paragraph}</p>
          ))}
        </div>
      </div>
      </div>
      <nav aria-label="Reading pages" className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-3 sm:px-4">
        <button type="button" className={buttonClass} disabled={pagination.page === 0} onClick={() => goToPage(pagination.page - 1)}>Previous page</button>
        <p role="status" className="text-sm tabular-nums text-secondary">Page {pagination.page + 1} of {pagination.total}</p>
        <button type="button" className={buttonClass} disabled={pagination.page >= pagination.total - 1} onClick={() => goToPage(pagination.page + 1)}>Next page</button>
      </nav>
      <div className="mt-3 shrink-0">{completionAction}</div>
    </div>
  )
}

export default function BookReadingContent({
  chapter,
  format,
  onRetryMedia,
  completionAction,
}: BookReadingContentProps) {
  const [textSize, setTextSize] = useState<(typeof textSizes)[number]>(textSizes[1])
  const [playbackSpeed, setPlaybackSpeed] = useState(1)
  const [failedMediaUrl, setFailedMediaUrl] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const media = format === 'text' ? null : chapter.media[format]
  const mediaFailed = media !== null && media.url === failedMediaUrl
  const { mediaRef, error: positionError } = useChapterMediaPosition(
    chapter.bookId,
    chapter.chapterNumber,
    format === 'video' ? 'video' : 'audio',
    media && !mediaFailed ? media.url : '',
  )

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
          <ChapterText
            chapter={chapter}
            textClassName={textSize.className}
            completionAction={completionAction}
            textSizeControls={(
          <div role="group" aria-label="Text size" className="flex shrink-0 items-center gap-1">
            <span className="mr-1 whitespace-nowrap text-xs text-secondary">Text size</span>
            {textSizes.map((size) => (
              <button
                key={size.label}
                type="button"
                aria-pressed={textSize.label === size.label}
                onClick={() => setTextSize(size)}
                className="min-h-10 rounded-lg border border-border px-2 text-xs text-secondary hover:text-primary focus-visible:ring-2 focus-visible:ring-accent aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-primary motion-safe:transition-colors"
              >
                {size.label}
              </button>
            ))}
          </div>
            )}
          />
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
            ref={(element) => {
              audioRef.current = element
              mediaRef.current = element
            }}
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
          ref={(element) => { mediaRef.current = element }}
          aria-label={`${chapter.title} video`}
          className="block aspect-video max-h-[75vh] w-full rounded-2xl bg-black object-contain"
          controls
          playsInline
          preload="metadata"
          src={media.url}
          onError={() => setFailedMediaUrl(media.url)}
        />
      )}
      {media && !mediaFailed && positionError && (
        <p role="alert" className="mt-3 text-sm text-error">{positionError}</p>
      )}
    </section>
  )
}
