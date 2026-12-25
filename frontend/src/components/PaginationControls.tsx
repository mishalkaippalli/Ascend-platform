import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

interface PaginationControlsProps {
  label: string
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  children?: ReactNode
  className: string
  buttonClassName?: string
  layout?: 'grouped' | 'split'
  disabled?: boolean
}

const defaultButtonClass = 'inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40'

export default function PaginationControls({
  label,
  page,
  totalPages,
  onPageChange,
  children,
  className,
  buttonClassName = defaultButtonClass,
  layout = 'grouped',
  disabled = false,
}: PaginationControlsProps) {
  const grouped = layout === 'grouped'
  const previous = (
    <button
      type="button"
      className={buttonClassName}
      disabled={disabled || page <= 1}
      onClick={() => onPageChange(page - 1)}
    >
      {grouped && <ChevronLeft aria-hidden="true" size={17} />}
      Previous
    </button>
  )
  const next = (
    <button
      type="button"
      className={buttonClassName}
      disabled={disabled || page >= totalPages}
      onClick={() => onPageChange(page + 1)}
    >
      Next
      {grouped && <ChevronRight aria-hidden="true" size={17} />}
    </button>
  )

  return (
    <nav aria-label={label} className={className}>
      {grouped ? (
        <>
          {children}
          <div className="flex items-center gap-2">
            {previous}
            {next}
          </div>
        </>
      ) : (
        <>
          {previous}
          {children}
          {next}
        </>
      )}
    </nav>
  )
}
