interface BookInformationFormProps {
  title: string
  description: string
  titleError?: string
  descriptionError?: string
  onTitleChange: (value: string) => void
  onDescriptionChange: (value: string) => void
}

const inputClasses =
  'w-full rounded-xl border border-border bg-background px-4 py-3 text-primary placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60'

const labelClasses = 'mb-2 block text-sm font-medium text-primary'

function BookInformationForm({
  title,
  description,
  titleError,
  descriptionError,
  onTitleChange,
  onDescriptionChange,
}: BookInformationFormProps) {
  return (
    <>
      {/* Book title */}
      <div>
        <label htmlFor="title" className={labelClasses}>
          Book title <span className="text-error">*</span>
        </label>

        <input
          id="title"
          type="text"
          maxLength={200}
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
          placeholder="Enter the book title"
          className={inputClasses}
          aria-invalid={Boolean(titleError)}
          aria-describedby={titleError ? 'title-error' : undefined}
        />

        {titleError && (
          <p id="title-error" className="mt-2 text-sm text-error">
            {titleError}
          </p>
        )}
      </div>

      {/* Book description */}
      <div>
        <label htmlFor="description" className={labelClasses}>
          Description <span className="text-error">*</span>
        </label>

        <textarea
          id="description"
          rows={5}
          maxLength={10000}
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          placeholder="Describe the book, its key ideas, and what readers will learn."
          className={inputClasses}
          aria-invalid={Boolean(descriptionError)}
          aria-describedby={
            descriptionError ? 'description-error' : undefined
          }
        />

        <div className="mt-1 flex justify-between gap-3 text-xs text-secondary">
          {descriptionError ? (
            <p id="description-error" className="text-error">
              {descriptionError}
            </p>
          ) : (
            <span>Give readers a clear overview.</span>
          )}

          <span>{description.length}/10,000</span>
        </div>
      </div>
    </>
  )
}

export default BookInformationForm