
import { CheckCircle, RefreshCw } from 'lucide-react'
import type { PublicCategory } from '../../../types/category'

interface CategorySelectionProps {
  categories: PublicCategory[]
  selectedCategoryIds: string[]
  isLoading: boolean
  error: string
  fieldError?: string
  onToggle: (categoryId: string) => void
  onRetry: () => void
}

function CategorySelection({
  categories,
  selectedCategoryIds,
  isLoading,
  error,
  fieldError,
  onToggle,
  onRetry,
}: CategorySelectionProps) {
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-foreground">
          Categories
        </h3>
        <p className="text-sm text-muted">
          Select the categories that best describe your book.
        </p>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Loading categories...
        </div>
      ) : error ? (
        <div className="space-y-3 rounded-lg border border-error/30 bg-error/5 p-4">
          <p className="text-sm text-error">{error}</p>

          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 text-sm font-medium text-primary"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      ) : categories.length === 0 ? (
        <p className="text-sm text-muted">
          No categories are currently available.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => {
            const isSelected = selectedCategoryIds.includes(category.id)

            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onToggle(category.id)}
                className={`flex items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-primary bg-primary/5 text-foreground'
                    : 'border-border bg-surface text-foreground hover:border-primary/50'
                }`}
              >
                <span className="text-sm font-medium">
                  {category.name}
                </span>

                {isSelected && (
                  <CheckCircle className="h-4 w-4 shrink-0 text-primary" />
                )}
              </button>
            )
          })}
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">
          {selectedCategoryIds.length} selected
        </p>
      </div>

      {fieldError && (
        <p className="text-sm text-error">{fieldError}</p>
      )}
    </section>
  )
}

export default CategorySelection
