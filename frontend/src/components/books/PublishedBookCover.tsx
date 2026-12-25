import { BookOpen } from 'lucide-react'
import { useState } from 'react'

interface PublishedBookCoverProps {
  url: string | null
  className: string
  loading?: 'eager' | 'lazy'
  fit?: 'contain' | 'cover'
}

export function PublishedBookCover({
  url,
  className,
  loading = 'lazy',
  fit = 'contain',
}: PublishedBookCoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  return (
    <div className={`relative grid place-items-center overflow-hidden bg-surface ${className}`}>
      {url && url !== failedUrl ? (
        <img
          src={url}
          alt=""
          loading={loading}
          className={`absolute inset-0 h-full w-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <BookOpen aria-hidden="true" size={36} className="text-muted" />
      )}
    </div>
  )
}
