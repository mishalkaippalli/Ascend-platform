interface BookPricingLanguageFormProps {
  price: string
  salePrice: string
  language: string
  priceError?: string
  salePriceError?: string
  languageError?: string
  onPriceChange: (value: string) => void
  onSalePriceChange: (value: string) => void
  onLanguageChange: (value: string) => void
}

const inputClasses =
  'w-full rounded-xl border border-border bg-background px-4 py-3 text-primary placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60'

const labelClasses = 'mb-2 block text-sm font-medium text-primary'

function BookPricingLanguageForm({
  price,
  salePrice,
  language,
  priceError,
  salePriceError,
  languageError,
  onPriceChange,
  onSalePriceChange,
  onLanguageChange,
}: BookPricingLanguageFormProps) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-5 sm:p-7">
      <h2 className="text-lg font-semibold">Pricing and language</h2>

      <p className="mt-1 text-sm text-secondary">
        Set the regular price and an optional discounted price.
      </p>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="price" className={labelClasses}>
            Price (₹) <span className="text-error">*</span>
          </label>

          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-secondary">
              ₹
            </span>

            <input
              id="price"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={price}
              onChange={(event) => onPriceChange(event.target.value)}
              placeholder="499.00"
              className={`${inputClasses} pl-9`}
              aria-invalid={Boolean(priceError)}
            />
          </div>

          {priceError && (
            <p className="mt-2 text-sm text-error">{priceError}</p>
          )}
        </div>

        <div>
          <label htmlFor="salePrice" className={labelClasses}>
            Sale price (₹)
          </label>

          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-secondary">
              ₹
            </span>

            <input
              id="salePrice"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={salePrice}
              onChange={(event) => onSalePriceChange(event.target.value)}
              placeholder="Optional"
              className={`${inputClasses} pl-9`}
              aria-invalid={Boolean(salePriceError)}
            />
          </div>

          {salePriceError ? (
            <p className="mt-2 text-sm text-error">{salePriceError}</p>
          ) : (
            <p className="mt-2 text-xs text-secondary">
              Must be lower than the regular price.
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="language" className={labelClasses}>
            Language <span className="text-error">*</span>
          </label>

          <input
            id="language"
            type="text"
            maxLength={50}
            value={language}
            onChange={(event) => onLanguageChange(event.target.value)}
            placeholder="e.g. en"
            className={inputClasses}
            aria-invalid={Boolean(languageError)}
          />

          {languageError ? (
            <p className="mt-2 text-sm text-error">{languageError}</p>
          ) : (
            <p className="mt-2 text-xs text-secondary">
              Enter the language code or name, such as en or English.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

export default BookPricingLanguageForm