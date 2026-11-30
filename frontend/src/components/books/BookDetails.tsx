interface BookDetailsProps {
  title: string
  description: string
  authors: readonly string[]
  categories: readonly string[]
  coverUrl?: string | null
  previewText?: string
  audioUrl?: string | null
  videoUrl?: string | null
}

export default function BookDetails({
  title,
  description,
  authors,
  categories,
  coverUrl,
  previewText,
  audioUrl,
  videoUrl,
}: BookDetailsProps) {
  return (
    <article className="space-y-6 rounded-2xl border border-border bg-surface p-5 text-primary sm:p-7">
      <div className="flex flex-col gap-5 sm:flex-row">
        {coverUrl && (
          <img
            src={coverUrl}
            alt={`Cover of ${title}`}
            className="w-32 shrink-0 self-start rounded-lg border border-border"
          />
        )}

        <div className="min-w-0 space-y-3">
          <h1 className="break-words font-serif text-3xl">{title}</h1>
          {authors.length > 0 && <p className="text-secondary">{authors.join(', ')}</p>}
          {categories.length > 0 && (
            <p className="text-sm text-secondary">{categories.join(' · ')}</p>
          )}
          <p className="whitespace-pre-wrap break-words leading-relaxed">{description}</p>
        </div>
      </div>

      {previewText && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Preview</h2>
          <p className="whitespace-pre-wrap break-words leading-relaxed">{previewText}</p>
        </section>
      )}

      {audioUrl && (
        <audio
          aria-label="Book audio preview"
          className="w-full"
          controls
          preload="metadata"
          src={audioUrl}
        />
      )}
      {videoUrl && (
        <video
          aria-label="Book promotional video"
          className="max-h-96 w-full rounded-lg bg-background"
          controls
          preload="metadata"
          src={videoUrl}
        />
      )}
    </article>
  )
}
