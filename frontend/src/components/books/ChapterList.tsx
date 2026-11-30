import type { BookChapterOverview } from '../../types/bookChapter'

interface ChapterListProps {
  chapters: readonly BookChapterOverview[]
  selectedChapterNumber: number | null
  onSelect: (chapterNumber: number) => void
}

export default function ChapterList({
  chapters,
  selectedChapterNumber,
  onSelect,
}: ChapterListProps) {
  return (
    <section aria-label="Chapters" className="space-y-3">
      <h2 className="text-lg font-semibold">Chapters</h2>

      {chapters.length === 0 ? (
        <p className="text-sm text-secondary">No chapters available.</p>
      ) : (
        <ul className="space-y-2">
          {chapters.map((chapter) => {
            const selected = chapter.chapterNumber === selectedChapterNumber

            return (
              <li key={chapter.id}>
                <button
                  type="button"
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => onSelect(chapter.chapterNumber)}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition focus-visible:ring-2 focus-visible:ring-accent ${
                    selected
                      ? 'border-accent bg-accent-soft text-primary'
                      : 'border-border bg-surface text-secondary hover:bg-background hover:text-primary'
                  }`}
                >
                  {chapter.chapterNumber}. {chapter.title}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
