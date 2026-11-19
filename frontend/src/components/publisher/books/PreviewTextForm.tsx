
interface PreviewTextFormProps {
  previewText: string
  error?: string
  onPreviewTextChange: (value: string) => void
}

const inputClasses =
  'w-full rounded-xl border border-border bg-background px-4 py-3 text-primary placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60'

export default function PreviewTextForm({
  previewText,
  error,
  onPreviewTextChange,
}: PreviewTextFormProps) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-5 sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            Preview text <span className="text-error">*</span>
          </h2>
          <p className="mt-1 text-sm text-secondary">
            Add a sample of your book for readers to explore before purchasing.
          </p>
        </div>

        <span className="rounded-full border border-border px-3 py-1 text-xs text-secondary">
          Required
        </span>
      </div>

      <textarea
        id="previewText"
        rows={6}
        maxLength={5000}
        value={previewText}
        onChange={(event) => onPreviewTextChange(event.target.value)}
        placeholder="Enter a sample from your book (minimum 200 characters)..."
        className={`${inputClasses} mt-4`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'previewText-error' : undefined}
      />

      <div className="mt-2 flex justify-between gap-3 text-xs text-secondary">
        {error ? (
          <p id="previewText-error" className="text-error">
            {error}
          </p>
        ) : (
          <span>Minimum 200 characters.</span>
        )}

        <span>{previewText.length}/5,000</span>
      </div>
    </section>
  )
}
