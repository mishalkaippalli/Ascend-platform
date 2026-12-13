const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
})

interface PublishedBookPriceProps {
  price: number
  salePrice: number | null
  className: string
}

export function PublishedBookPrice({
  price,
  salePrice,
  className,
}: PublishedBookPriceProps) {
  return (
    <p className={className}>
      {salePrice === null ? (
        priceFormatter.format(price)
      ) : (
        <>
          <span>
            <span className="sr-only">Sale price </span>
            {priceFormatter.format(salePrice)}
          </span>
          <span className="font-normal text-secondary">
            <span className="sr-only">Original price </span>
            <s>{priceFormatter.format(price)}</s>
          </span>
        </>
      )}
    </p>
  )
}
