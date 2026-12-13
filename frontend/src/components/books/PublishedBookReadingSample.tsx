import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useMemo, useRef, useState, type RefObject } from 'react'

const SAMPLE_PAGE_LENGTH = 1200
const pageButtonClass =
  'inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-medium transition hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40'

function paginateSample(text: string): string[] {
  const sample = text.trim()
  if (!sample) return []
  if (sample.length <= SAMPLE_PAGE_LENGTH) return [sample]

  // Keep words intact, including in languages that do not use spaces between words.
  const segments =
    typeof Intl.Segmenter === 'function'
      ? Array.from(
          new Intl.Segmenter(undefined, { granularity: 'word' }).segment(sample),
          ({ segment }) => segment,
        )
      : (sample.match(/\s+|\S+/g) ?? [])
  const pages: string[] = []
  let page = ''

  for (const segment of segments) {
    if (page && page.length + segment.length > SAMPLE_PAGE_LENGTH) {
      pages.push(page.trimEnd())
      page = ''
    }

    page += page ? segment : segment.trimStart()
  }

  if (page) pages.push(page.trimEnd())
  return pages
}

export function PublishedBookReadingSample({
  text,
  dialogRef,
}: {
  text: string
  dialogRef: RefObject<HTMLDialogElement | null>
}) {
  const pages = useMemo(() => paginateSample(text), [text])
  const [pageIndex, setPageIndex] = useState(0)
  const readingArea = useRef<HTMLDivElement>(null)

  if (pages.length === 0) return null

  const currentIndex = Math.min(pageIndex, pages.length - 1)

  function goToPage(index: number) {
    setPageIndex(index)
    readingArea.current?.scrollTo({ top: 0 })
    readingArea.current?.focus({ preventScroll: true })
  }

  return (
    <dialog
      ref={dialogRef}
      id="reading-sample"
      aria-labelledby="reading-sample-heading"
      className="m-auto w-[calc(100%_-_2rem)] max-w-3xl overflow-hidden rounded-2xl border border-border bg-surface p-0 text-primary shadow-xl backdrop:bg-black/60"
    >
      <div className="flex max-h-[calc(100dvh_-_2rem)] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-8">
          <h2 id="reading-sample-heading" className="font-serif text-2xl sm:text-3xl">
            Reading sample
          </h2>
          <form method="dialog">
            <button
              type="submit"
              aria-label="Close reading sample"
              className="grid size-10 place-items-center rounded-lg border border-border text-secondary transition hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X aria-hidden="true" size={18} />
            </button>
          </form>
        </header>

        <div
          ref={readingArea}
          tabIndex={0}
          role="region"
          aria-label="Sample text"
          className="min-h-0 overflow-y-auto overscroll-contain px-5 py-5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent sm:px-8 sm:py-6"
        >
          <p className="mx-auto max-w-[68ch] whitespace-pre-wrap break-words text-base leading-8 text-secondary sm:text-lg sm:leading-9">
            {pages[currentIndex]}
          </p>
        </div>

        {pages.length > 1 && (
          <nav
            aria-label="Reading sample pagination"
            className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 sm:px-8"
          >
            <p role="status" className="text-sm tabular-nums text-secondary">
              Page {currentIndex + 1} of {pages.length}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => goToPage(currentIndex - 1)}
                disabled={currentIndex === 0}
                className={pageButtonClass}
              >
                <ChevronLeft aria-hidden="true" size={16} />
                Previous
              </button>
              <button
                type="button"
                onClick={() => goToPage(currentIndex + 1)}
                disabled={currentIndex === pages.length - 1}
                className={pageButtonClass}
              >
                Next
                <ChevronRight aria-hidden="true" size={16} />
              </button>
            </div>
          </nav>
        )}
      </div>
    </dialog>
  )
}
