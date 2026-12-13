import type { ReactNode } from 'react'
import type { PublishedBookDetails } from '../../types/publicBook'

type PublishedBookPreviewsProps = Pick<
  PublishedBookDetails,
  'promotionalVideo' | 'audioPreview'
> & { readSampleAction: ReactNode }

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
}

export function PublishedBookPreviews({
  promotionalVideo,
  audioPreview,
  readSampleAction,
}: PublishedBookPreviewsProps) {
  if (!promotionalVideo && !audioPreview) return null

  return (
    <section aria-label="Media previews" className="min-w-0">
      <div className="space-y-4">
        {promotionalVideo && (
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="flex items-baseline justify-between gap-3 p-4 sm:px-5">
              <h2 id="book-video-label" className="font-semibold">
                Promotional video
              </h2>
              <time
                dateTime={`PT${promotionalVideo.durationSeconds}S`}
                className="text-sm tabular-nums text-secondary"
              >
                {formatDuration(promotionalVideo.durationSeconds)}
              </time>
            </div>
            <div className="relative aspect-video w-full bg-neutral-950">
              <video
                aria-labelledby="book-video-label"
                className="absolute inset-0 h-full w-full object-contain"
                controls
                playsInline
                preload="metadata"
                src={promotionalVideo.url}
              >
                Your browser does not support video playback.
              </video>
            </div>
          </div>
        )}

        {audioPreview && (
          <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="book-audio-label" className="font-semibold">
                Audio sample
              </h2>
              <time
                dateTime={`PT${audioPreview.durationSeconds}S`}
                className="text-sm tabular-nums text-secondary"
              >
                {formatDuration(audioPreview.durationSeconds)}
              </time>
            </div>
            <audio
              aria-labelledby="book-audio-label"
              className="mt-4 w-full"
              controls
              preload="metadata"
              src={audioPreview.url}
            >
              Your browser does not support audio playback.
            </audio>
          </div>
        )}

        {readSampleAction}
      </div>
    </section>
  )
}
