export interface BookFormState {
  title: string
  description: string
  authorIds: string[]
  categoryIds: string[]
  price: string
  salePrice: string
  language: string
  previewText: string
}

export interface BookFormErrors {
  title?: string
  description?: string
  authors?: string
  categoryIds?: string
  price?: string
  salePrice?: string
  language?: string
  previewText?: string
}

export function areBookFormsEqual(
  first: BookFormState,
  second: BookFormState,
): boolean {
  const sameIds = (left: string[], right: string[]) => {
    if (left.length !== right.length) return false

    const sortedLeft = [...left].sort()
    const sortedRight = [...right].sort()

    return sortedLeft.every((id, index) => id === sortedRight[index])
  }

  return (
    first.title === second.title &&
    first.description === second.description &&
    sameIds(first.authorIds, second.authorIds) &&
    sameIds(first.categoryIds, second.categoryIds) &&
    first.price === second.price &&
    first.salePrice === second.salePrice &&
    first.language === second.language &&
    first.previewText === second.previewText
  )
}

function isValidPrice(value: string): boolean {
  return (
    /^\d+(\.\d{1,2})?$/.test(value.trim()) &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0
  )
}

export function validateBookForm(form: BookFormState): BookFormErrors {
  const nextErrors: BookFormErrors = {}
  const title = form.title.trim()
  const description = form.description.trim()
  const previewText = form.previewText.trim()

  if (!title) {
    nextErrors.title = 'Book title is required.'
  } else if (title.length > 200) {
    nextErrors.title = 'Title cannot exceed 200 characters.'
  }

  if (!description) {
    nextErrors.description = 'Description is required.'
  } else if (description.length > 10000) {
    nextErrors.description = 'Description cannot exceed 10,000 characters.'
  }

  if (form.authorIds.length === 0) {
    nextErrors.authors = 'Select at least one author.'
  } else if (form.authorIds.length > 20) {
    nextErrors.authors = 'You can select a maximum of 20 authors.'
  }

  if (form.categoryIds.length === 0) {
    nextErrors.categoryIds = 'Select at least one category.'
  }

  if (!form.price.trim()) {
    nextErrors.price = 'Price is required.'
  } else if (!isValidPrice(form.price)) {
    nextErrors.price =
      'Enter a valid non-negative price with up to two decimal places.'
  }

  if (form.salePrice.trim()) {
    if (!isValidPrice(form.salePrice)) {
      nextErrors.salePrice =
        'Enter a valid sale price with up to two decimal places.'
    } else if (
      isValidPrice(form.price) &&
      Number(form.salePrice) >= Number(form.price)
    ) {
      nextErrors.salePrice = 'Sale price must be lower than the regular price.'
    }
  }

  if (!form.language.trim()) {
    nextErrors.language = 'Language is required.'
  } else if (form.language.trim().length > 50) {
    nextErrors.language = 'Language cannot exceed 50 characters.'
  }

  if (!previewText) {
    nextErrors.previewText = 'Preview text is required.'
  } else if (previewText.length < 200) {
    nextErrors.previewText = 'Preview text must contain at least 200 characters.'
  } else if (previewText.length > 5000) {
    nextErrors.previewText = 'Preview text cannot exceed 5,000 characters.'
  }

  return nextErrors
}
