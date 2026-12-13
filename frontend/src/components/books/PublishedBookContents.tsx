import { BookOpen, Headphones, PlayCircle } from 'lucide-react'
import type { PublishedBookDetails } from '../../types/publicBook'

const chapterFormats = [
  { key: 'text', label: 'Text', Icon: BookOpen },
  { key: 'audio', label: 'Audio', Icon: Headphones },
  { key: 'video', label: 'Video', Icon: PlayCircle },
] as const

export function PublishedBookContents({
  chapters,
}: Pick<PublishedBookDetails, 'chapters'>) {
  if (chapters.length === 0) return null

  return (
    <section aria-labelledby="book-contents-heading" className="mt-8 sm:mt-10">
      <h2 id="book-contents-heading" className="font-serif text-3xl">
        Table of contents
      </h2>

      <ol className="mt-5 divide-y divide-border rounded-xl border border-border bg-surface">
        {chapters.map((chapter) => {
          const availableFormats = chapterFormats.filter(({ key }) => chapter.formats?.[key])

          return (
            <li
              key={chapter.chapterNumber}
              value={chapter.chapterNumber}
              className="flex items-start gap-4 p-4 sm:px-5"
            >
              <span
                aria-hidden="true"
                className="grid min-h-8 min-w-8 shrink-0 place-items-center rounded-lg bg-background px-1.5 text-sm font-semibold tabular-nums text-secondary"
              >
                {chapter.chapterNumber}
              </span>
              <div className="min-w-0 pt-1">
                <h3 className="break-words font-semibold">
                  <span className="sr-only">Chapter {chapter.chapterNumber}. </span>
                  {chapter.title}
                </h3>
                {chapter.summary && (
                  <p className="mt-1 whitespace-pre-line break-words text-sm leading-6 text-secondary">
                    {chapter.summary}
                  </p>
                )}
                {availableFormats.length > 0 && (
                  <ul aria-label="Available formats" className="mt-2 flex flex-wrap gap-2">
                    {availableFormats.map(({ key, label, Icon }) => (
                      <li
                        key={key}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2 py-1 text-xs font-medium text-secondary"
                      >
                        <Icon aria-hidden="true" size={14} />
                        {label}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
