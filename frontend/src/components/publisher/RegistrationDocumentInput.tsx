import { useId } from 'react'
import { Upload } from 'lucide-react'
import { PUBLISHER_DOCUMENT_ACCEPT } from '../../schemas/publisherDocumentSchema'

interface Props {
  error: string | undefined
  disabled: boolean
  file: File | null
  onChange: (file: File | null) => void
}

export default function RegistrationDocumentInput({ error, disabled, file, onChange }: Props) {
  const id = useId()
  const description = [`${id}-help`, file && `${id}-filename`, error && `${id}-error`]
    .filter(Boolean)
    .join(' ')

  return (
    <div>
      <p id={`${id}-label`} className="text-sm font-medium text-primary">
        Publisher registration document *
      </p>
      <p id={`${id}-help`} className="mt-1 text-sm text-secondary">
        Upload your official publisher registration as a PDF, JPEG, or PNG up to 10 MB.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <input
          id={id}
          type="file"
          accept={PUBLISHER_DOCUMENT_ACCEPT}
          required
          disabled={disabled}
          aria-labelledby={`${id}-label`}
          aria-invalid={Boolean(error)}
          aria-describedby={description}
          onChange={(event) => onChange(event.target.files?.[0] ?? null)}
          className="peer sr-only"
        />
        <label
          htmlFor={id}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-primary transition hover:bg-background peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-disabled:pointer-events-none peer-disabled:opacity-50"
        >
          <Upload size={16} aria-hidden="true" />
          {file ? 'Choose another' : 'Choose file'}
        </label>
        {file && (
          <p id={`${id}-filename`} className="min-w-0 wrap-anywhere text-sm text-secondary">
            {file.name}
          </p>
        )}
      </div>
      {error && <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-error">{error}</p>}
    </div>
  )
}
