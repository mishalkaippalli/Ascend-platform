interface ChapterContentProps {
  title: string
  readingContent: string
  audioUrl?: string | null
  videoUrl?: string | null
}

export default function ChapterContent({
  title,
  readingContent,
  audioUrl,
  videoUrl,
}: ChapterContentProps) {
  return (
    <article className="space-y-5 rounded-2xl border border-border bg-surface p-5 text-primary">
      <h2 className="text-xl font-semibold">{title}</h2>

      <p className="whitespace-pre-wrap break-words leading-relaxed">
        {readingContent}
      </p>

      {audioUrl && (
        <audio
          aria-label={`${title} audio`}
          className="w-full"
          controls
          preload="metadata"
          src={audioUrl}
        />
      )}

      {videoUrl && (
        <video
          aria-label={`${title} video`}
          className="max-h-96 w-full rounded-lg bg-background"
          controls
          preload="metadata"
          src={videoUrl}
        />
      )}
    </article>
  )
}
