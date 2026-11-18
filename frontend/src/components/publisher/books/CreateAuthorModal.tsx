
import type { FormEventHandler } from 'react'
import { Plus, RefreshCw, X } from 'lucide-react'

interface CreateAuthorModalProps {
  authorName: string
  authorOrigin: string
  authorBio: string
  authorFormError: string
  isCreatingAuthor: boolean
  onNameChange: (value: string) => void
  onOriginChange: (value: string) => void
  onBioChange: (value: string) => void
  onSubmit: FormEventHandler<HTMLFormElement>
  onClose: () => void
}

const inputClasses =
  'w-full rounded-xl border border-border bg-background px-4 py-3 text-primary placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60'

const labelClasses = 'mb-2 block text-sm font-medium text-primary'

function CreateAuthorModal({
  authorName,
  authorOrigin,
  authorBio,
  authorFormError,
  isCreatingAuthor,
  onNameChange,
  onOriginChange,
  onBioChange,
  onSubmit,
  onClose,
}: CreateAuthorModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !isCreatingAuthor
        ) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-author-title"
        className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl"
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2
              id="create-author-title"
              className="text-xl font-semibold"
            >
              Create a new author
            </h2>

            <p className="mt-1 text-sm text-secondary">
              Add an author to your publisher profile.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isCreatingAuthor}
            aria-label="Close modal"
            className="rounded-lg p-2 text-secondary transition hover:bg-background disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {authorFormError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-error/20 bg-error/10 p-3 text-sm text-error"
          >
            {authorFormError}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="authorName" className={labelClasses}>
              Author name <span className="text-error">*</span>
            </label>

            <input
              id="authorName"
              type="text"
              value={authorName}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="Enter author name"
              maxLength={150}
              className={inputClasses}
              required
            />
          </div>

          <div>
            <label htmlFor="authorOrigin" className={labelClasses}>
              Origin
            </label>

            <input
              id="authorOrigin"
              type="text"
              value={authorOrigin}
              onChange={(event) => onOriginChange(event.target.value)}
              placeholder="e.g. Kerala, India"
              className={inputClasses}
            />
          </div>

          <div>
            <label htmlFor="authorBio" className={labelClasses}>
              Biography
            </label>

            <textarea
              id="authorBio"
              rows={4}
              value={authorBio}
              onChange={(event) => onBioChange(event.target.value)}
              placeholder="Write a short author biography..."
              className={inputClasses}
            />
          </div>

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isCreatingAuthor}
              className="rounded-xl border border-border px-5 py-3 text-sm font-medium transition hover:bg-background disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isCreatingAuthor || !authorName.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isCreatingAuthor ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Create author
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default CreateAuthorModal
