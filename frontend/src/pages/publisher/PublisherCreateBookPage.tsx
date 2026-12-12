
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  BookOpen,
  CheckCircle,
  ChevronDown,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import type { PublicCategory } from '../../types/category'
import type { CreateBookDTO, SubmitBookResponse, UpdateBookDTO } from '../../types/book'
import type { BookAssetType } from '../../types/bookAsset'
import type { Author, CreateAuthorDTO } from '../../types/author'
import {
  createAuthor,
  getMyAuthors,
} from '../../services/publisher/authorService'
import {
  createBook,
  getBookCategories,
  updateBook,
  deleteBook,
  submitBook,
} from '../../services/publisher/bookService'
import AuthorSelection from '../../components/publisher/books/AuthorSelection'
import CategorySelection from '../../components/publisher/books/CategorySelection'
import CreateAuthorModal from '../../components/publisher/books/CreateAuthorModal'
import BookInformationForm from '../../components/publisher/books/BookInformationForm'
import BookPricingLanguageForm from '../../components/publisher/books/BookPricingLanguageForm'
import PreviewTextForm from '../../components/publisher/books/PreviewTextForm'
import BookMediaManagement from '../../components/publisher/books/BookMediaManagement'
import BookChapterManagement from '../../components/publisher/books/BookChapterManagement'

interface BookFormErrors {
  title?: string
  description?: string
  authors?: string
  categoryIds?: string
  price?: string
  salePrice?: string
  language?: string
  previewText?: string
}

interface CreatedBook {
  id: string
  title: string
  slug: string
  status: 'draft'
}

const initialForm = {
  title: '',
  description: '',
  authorIds: [] as string[],
  categoryIds: [] as string[],
  price: '',
  salePrice: '',
  language: '',
  previewText: '',
}

type BookFormState = typeof initialForm

// Send null for a removed discount and omit an unchanged sale price.
function toBookUpdatePayload(
  payload: CreateBookDTO,
  savedSalePrice: string | undefined,
): UpdateBookDTO {
  const { salePrice, ...fields } = payload
  const nextSalePrice = salePrice ?? null
  const previousSalePrice = savedSalePrice?.trim() ? Number(savedSalePrice) : null

  return nextSalePrice === previousSalePrice
    ? fields
    : { ...fields, salePrice: nextSalePrice }
}

interface ChapterCompletionStatus {
  total: number
  complete: number
}

function areBookFormsEqual(first: BookFormState, second: BookFormState): boolean {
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

function getApiErrorMessage(error: unknown, fallback?: string): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status
    const message = error.response?.data?.message

    if (status === 401) {
      return 'Your session may have expired. Please sign in again.'
    }

    if (status === 403 && !fallback) {
      return 'Your publisher account may not be approved to create books yet.'
    }

    if (typeof message === 'string' && message.trim()) {
      return message
    }

    if (!error.response) {
      return 'Unable to connect to the server. Please check your connection and try again.'
    }
  }

  return fallback ?? 'Something went wrong. Please try again.'
}

// Prices must be non-negative and have at most two decimal places.
function isValidPrice(value: string): boolean {
  return /^\d+(\.\d{1,2})?$/.test(value.trim()) &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0
}

export default function PublisherCreateBookPage() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState<PublicCategory[]>([])
  const [isLoadingCategories, setIsLoadingCategories] = useState(true)
  const [categoryError, setCategoryError] = useState('')

  // Available authors belonging to this publisher.
  const [authors, setAuthors] = useState<Author[]>([])
  const [isLoadingAuthors, setIsLoadingAuthors] = useState(true)
  const [authorError, setAuthorError] = useState('')

  // Author search and creation modal state.
  const [isAuthorModalOpen, setIsAuthorModalOpen] = useState(false)
  const [isCreatingAuthor, setIsCreatingAuthor] = useState(false)

  // New author form fields.
  const [authorName, setAuthorName] = useState('')
  const [authorOrigin, setAuthorOrigin] = useState('')
  const [authorBio, setAuthorBio] = useState('')
  const [authorFormError, setAuthorFormError] = useState('')

  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState<BookFormErrors>({})
  const [submitError, setSubmitError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [createdBook, setCreatedBook] = useState<CreatedBook | null>(null)
  const [savedForm, setSavedForm] = useState<BookFormState | null>(null)
  const [isBookDetailsExpanded, setIsBookDetailsExpanded] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [bookAssetStatus, setBookAssetStatus] = useState<Record<BookAssetType, boolean>>({
    coverImage: false,
    promotionalVideo: false,
    audioPreview: false,
  })
  const [chapterCompletion, setChapterCompletion] = useState<ChapterCompletionStatus>({
    total: 0,
    complete: 0,
  })
  const [isSubmittingForReview, setIsSubmittingForReview] = useState(false)
  const [isSavingDraft, setIsSavingDraft] = useState(false)
  const [submissionError, setSubmissionError] = useState('')
  const [draftActionError, setDraftActionError] = useState('')
  const [isDeletingBook, setIsDeletingBook] = useState(false)
  const deletePending = useRef(false)
  const [submittedBook, setSubmittedBook] = useState<SubmitBookResponse['data'] | null>(null)

  const handleRequiredBookAssetsChange = useCallback(
    (status: Record<BookAssetType, boolean>) => {
      setBookAssetStatus(status)
    },
    [],
  )

  const handleChapterCompletionChange = useCallback(
    (status: ChapterCompletionStatus) => {
      setChapterCompletion(status)
    },
    [],
  )

  const allRequiredBookAssetsComplete =
    bookAssetStatus.coverImage &&
    bookAssetStatus.promotionalVideo &&
    bookAssetStatus.audioPreview

  const allChaptersComplete =
    chapterCompletion.total > 0 &&
    chapterCompletion.complete === chapterCompletion.total

  // Scroll to Step 2 after the first successful draft creation.
  const bookMediaStepRef = useRef<HTMLDivElement | null>(null)
  const shouldScrollToMediaRef = useRef(false)

  // Load active categories when the page mounts.
  useEffect(() => {
    let isActive = true

    async function loadCategories() {
      try {
        const result = await getBookCategories()

        if (isActive) {
          setCategories(result)
          setCategoryError('')
        }
      } catch (error) {
        if (isActive) {
          setCategoryError(getApiErrorMessage(error))
        }
      } finally {
        if (isActive) {
          setIsLoadingCategories(false)
        }
      }
    }

    void loadCategories()

    // Prevent updates if the page unmounts before the request finishes.
    return () => {
      isActive = false
    }
  }, [])

  useEffect(() => {
    let isActive = true

    async function loadAuthors() {
      try {
        const result = await getMyAuthors()

        if (isActive) {
          setAuthors(result)
          setAuthorError('')
        }
      } catch (error) {
        if (isActive) {
          setAuthorError(getApiErrorMessage(error))
        }
      } finally {
        if (isActive) {
          setIsLoadingAuthors(false)
        }
      }
    }

    void loadAuthors()

    return () => {
      isActive = false
    }
  }, [])

  // Move the publisher to Step 2 once the backend has created the draft.
  useEffect(() => {
    if (
      createdBook &&
      !isBookDetailsExpanded &&
      shouldScrollToMediaRef.current
    ) {
      shouldScrollToMediaRef.current = false
      bookMediaStepRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }
  }, [createdBook, isBookDetailsExpanded])

// Add or remove an author ID without creating duplicate selections.
function toggleAuthor(authorId: string) {
  const isSelected = form.authorIds.includes(authorId)

  // Give the user feedback instead of silently ignoring selections over the limit.
  if (!isSelected && form.authorIds.length >= 20) {
    setErrors((current) => ({
      ...current,
      authors: 'You can select a maximum of 20 authors.',
    }))
    return
  }

  setForm((current) => ({
    ...current,
    authorIds: isSelected
      ? current.authorIds.filter((id) => id !== authorId)
      : [...current.authorIds, authorId],
  }))

  setErrors((current) => ({ ...current, authors: undefined }))
  setSubmitError('')
  setSuccessMessage('')
}

// Create a new author and automatically select the returned ID.
async function handleCreateAuthor(event: FormEvent<HTMLFormElement>) {
  event.preventDefault()

  if (isCreatingAuthor) return

  const trimmedName = authorName.trim()
  const trimmedOrigin = authorOrigin.trim()
  const trimmedBio = authorBio.trim()

  if (!trimmedName) {
    setAuthorFormError('Author name is required.')
    return
  }

  if (form.authorIds.length >= 20) {
    setAuthorFormError('You can select a maximum of 20 authors.')
    return
  }

  const payload: CreateAuthorDTO = {
    name: trimmedName,
    ...(trimmedOrigin ? { origin: trimmedOrigin } : {}),
    ...(trimmedBio ? { bio: trimmedBio } : {}),
  }

  setIsCreatingAuthor(true)
  setAuthorFormError('')

  try {
    const newAuthor = await createAuthor(payload)

    setAuthors((current) => {
      // Avoid adding the same author twice.
      if (current.some((author) => author.id === newAuthor.id)) {
        return current
      }

      return [...current, newAuthor]
    })

    // Automatically select the newly created author's ID.
    setForm((current) => ({
      ...current,
      authorIds: current.authorIds.includes(newAuthor.id)
        ? current.authorIds
        : [...current.authorIds, newAuthor.id],
    }))

    setErrors((current) => ({ ...current, authors: undefined }))
    setSubmitError('')
    setSuccessMessage('')
    setAuthorName('')
    setAuthorOrigin('')
    setAuthorBio('')
    setIsAuthorModalOpen(false)
  } catch (error) {
    setAuthorFormError(getApiErrorMessage(error))
  } finally {
    setIsCreatingAuthor(false)
  }
}

async function handleRetryAuthors() {
  setIsLoadingAuthors(true)
  setAuthorError('')

  try {
    const result = await getMyAuthors()
    setAuthors(result)
  } catch (error) {
    setAuthorError(getApiErrorMessage(error))
  } finally {
    setIsLoadingAuthors(false)
  }
}

const handleRetryCategories = async () => {
  try {
    setIsLoadingCategories(true)
    setCategoryError('')

    const response = await getBookCategories()
    setCategories(response)
  } catch (error) {
    setCategoryError(getApiErrorMessage(error))
  } finally {
    setIsLoadingCategories(false)
  }
}

  function updateField(
    field: 'title' | 'description' | 'price' | 'salePrice' | 'language' | 'previewText',
    value: string,
  ) {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setSubmitError('')
    setSuccessMessage('')
  }

  function toggleCategory(categoryId: string) {
    setForm((current) => ({
      ...current,
      categoryIds: current.categoryIds.includes(categoryId)
        ? current.categoryIds.filter((id) => id !== categoryId)
        : [...current.categoryIds, categoryId],
    }))

    setErrors((current) => ({ ...current, categoryIds: undefined }))
    setSubmitError('')
    setSuccessMessage('')
  }

  function validateForm(): BookFormErrors {
    const nextErrors: BookFormErrors = {}

    const title = form.title.trim()
    const description = form.description.trim()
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

  const previewText = form.previewText.trim()

  if (!previewText) {
    nextErrors.previewText = 'Preview text is required.'
  } else if (previewText.length < 200) {
    nextErrors.previewText =
      'Preview text must contain at least 200 characters.'
  } else if (previewText.length > 5000) {
    nextErrors.previewText =
      'Preview text cannot exceed 5,000 characters.'
  }

    return nextErrors
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSubmitting || isDeletingBook) return

    setSubmitError('')

    const validationErrors = validateForm()

    setErrors(validationErrors)

    if (Object.keys(validationErrors).length > 0) {
      return
    }

    // Convert price inputs from strings to numbers before sending them.
    const payload: CreateBookDTO = {
      title: form.title.trim(),
      description: form.description.trim(),
      authorIds: form.authorIds,
      categoryIds: form.categoryIds,
      price: Number(form.price),
      language: form.language.trim(),
    }

    if (form.salePrice.trim()) {
      payload.salePrice = Number(form.salePrice)
    }

    payload.previewText = form.previewText.trim()

    setIsSubmitting(true)

    try {
      if (createdBook) {
        // Edit the existing draft. Do not call POST /books/create again.
        const result = await updateBook(
          createdBook.id,
          toBookUpdatePayload(payload, savedForm?.salePrice),
        )

        setCreatedBook((current) =>
          current
            ? { ...current, title: result.title, slug: result.slug }
            : current,
        )
        const nextSavedForm: BookFormState = {
          ...form,
          salePrice: result.salePrice === null ? '' : String(result.salePrice),
          authorIds: [...form.authorIds],
          categoryIds: [...form.categoryIds],
        }
        setForm(nextSavedForm)
        setSavedForm(nextSavedForm)
        setSuccessMessage('Book details updated successfully.')
        setIsBookDetailsExpanded(false)
      } else {
        // Create the draft once, then keep its ID for all later steps.
        const result = await createBook(payload)

        shouldScrollToMediaRef.current = true
        setCreatedBook(result)
        setSavedForm({
          ...form,
          authorIds: [...form.authorIds],
          categoryIds: [...form.categoryIds],
        })
        setSuccessMessage('Your book draft was created successfully.')
        setIsBookDetailsExpanded(false)
      }

      setErrors({})
    } catch (error) {
      setSubmitError(getApiErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  // Persist changed book information. Media and chapters are already saved
  // independently by their upload and chapter-management workflows.
  async function persistBookInformation(): Promise<boolean> {
    if (!createdBook) return false

    setDraftActionError('')

    if (savedForm && areBookFormsEqual(form, savedForm)) {
      setIsBookDetailsExpanded(false)
      return true
    }

    const validationErrors = validateForm()

    setErrors(validationErrors)

    if (Object.keys(validationErrors).length > 0) {
      setIsBookDetailsExpanded(true)
      setDraftActionError('Please correct the book information before continuing.')
      return false
    }

    const payload: CreateBookDTO = {
      title: form.title.trim(),
      description: form.description.trim(),
      authorIds: [...form.authorIds],
      categoryIds: [...form.categoryIds],
      price: Number(form.price),
      language: form.language.trim(),
      previewText: form.previewText.trim(),
    }

    if (form.salePrice.trim()) {
      payload.salePrice = Number(form.salePrice)
    }

    try {
      const result = await updateBook(
        createdBook.id,
        toBookUpdatePayload(payload, savedForm?.salePrice),
      )
      const nextSavedForm: BookFormState = {
        ...form,
        salePrice: result.salePrice === null ? '' : String(result.salePrice),
        authorIds: [...form.authorIds],
        categoryIds: [...form.categoryIds],
      }

      setCreatedBook((current) =>
        current ? { ...current, title: result.title, slug: result.slug } : current,
      )
      setForm(nextSavedForm)
      setSavedForm(nextSavedForm)
      setErrors({})
      setSuccessMessage('Your book information has been saved.')
      setIsBookDetailsExpanded(false)
      return true
    } catch (error) {
      setDraftActionError(getApiErrorMessage(error))
      setIsBookDetailsExpanded(true)
      return false
    }
  }

  // Save any unsaved book information, then return to the publisher's book list.
  async function handleSaveAsDraft() {
    if (isDeletingBook || !createdBook || isSavingDraft || isSubmitting || isSubmittingForReview) return

    setIsSavingDraft(true)

    try {
      const saved = await persistBookInformation()

      if (saved) {
        navigate('/publisher/books')
      }
    } finally {
      setIsSavingDraft(false)
    }
  }

  async function handleDeleteBook() {
    if (!createdBook || isSavingDraft || isSubmitting || isSubmittingForReview || deletePending.current) return

    deletePending.current = true
    setIsDeletingBook(true)
    setDraftActionError('')

    try {
      await deleteBook(createdBook.id)
      navigate('/publisher/books', { replace: true })
    } catch (error) {
      setDraftActionError(getApiErrorMessage(error, 'Unable to delete this book.'))
      deletePending.current = false
      setIsDeletingBook(false)
    }
  }

  async function handleSubmitForVerification() {
    if (
      !createdBook ||
      isDeletingBook ||
      isSubmittingForReview ||
      isSavingDraft ||
      isSubmitting ||
      submittedBook
    ) return

    setSubmissionError('')
    setDraftActionError('')

    const missingRequirements: string[] = []

    if (!bookAssetStatus.coverImage) missingRequirements.push('book cover image')
    if (!bookAssetStatus.promotionalVideo) missingRequirements.push('promotional video')
    if (!bookAssetStatus.audioPreview) missingRequirements.push('promotional audio preview')
    if (chapterCompletion.total === 0) {
      missingRequirements.push('at least one chapter')
    } else if (!allChaptersComplete) {
      missingRequirements.push('audio and video for every chapter')
    }

    if (missingRequirements.length > 0) {
      setSubmissionError(
        `Complete the following before submitting: ${missingRequirements.join(', ')}.`,
      )
      return
    }

    setIsSubmittingForReview(true)

    try {
      // Save book information changes before submitting the latest version.
      const informationSaved = await persistBookInformation()
      if (!informationSaved) return

      const result = await submitBook(createdBook.id)
      setSubmittedBook(result)
      setSuccessMessage('Your book was submitted for admin verification.')
      setIsBookDetailsExpanded(false)
    } catch (error) {
      setSubmissionError(getApiErrorMessage(error))
    } finally {
      setIsSubmittingForReview(false)
    }
  }

  function cancelBookDetailsEdit() {
    if (savedForm) {
      setForm({
        ...savedForm,
        authorIds: [...savedForm.authorIds],
        categoryIds: [...savedForm.categoryIds],
      })
    }

    setErrors({})
    setSubmitError('')
    setIsBookDetailsExpanded(false)
    setIsAuthorModalOpen(false)
  }

  function resetForm() {
    setForm(initialForm)
    setErrors({})
    setSubmitError('')
    setSuccessMessage('')
    setCreatedBook(null)
    setSavedForm(null)
    setIsBookDetailsExpanded(true)
    setIsAuthorModalOpen(false)
    setBookAssetStatus({
      coverImage: false,
      promotionalVideo: false,
      audioPreview: false,
    })
    setChapterCompletion({ total: 0, complete: 0 })
    setSubmissionError('')
    setSubmittedBook(null)
  }

  return (
    <main className="min-h-screen bg-background text-primary">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Page heading */}
        <div className="mb-8">
          <p className="text-sm font-medium text-accent">
            Publisher dashboard
          </p>

          <h1 className="mt-2 font-serif text-3xl sm:text-4xl">
            Create a book
          </h1>

          <p className="mt-3 max-w-2xl text-secondary">
            Complete each step to prepare your book for admin verification.
          </p>
        </div>

        {/* Step 1: Book information remains visible after the draft is created. */}
        <section className="mb-6 rounded-2xl border border-border bg-surface p-5 sm:p-7">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="rounded-xl bg-background p-3">
                <BookOpen className="h-5 w-5 text-accent" />
              </div>

              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-accent">
                  Step 1
                </p>
                <h2 className="text-lg font-semibold">Book information</h2>
                <p className="mt-1 text-sm text-secondary">
                  Add the information readers will see on your book page.
                </p>
              </div>
            </div>

            {createdBook && !submittedBook && !isBookDetailsExpanded && (
              <button
                type="button"
                onClick={() => {
                  setSubmitError('')
                  setIsBookDetailsExpanded(true)
                }}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-medium transition hover:bg-background"
              >
                <Pencil className="h-4 w-4" />
                Edit details
                <ChevronDown className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Collapsed summary shown after the first successful draft creation. */}
          {createdBook && !isBookDetailsExpanded && savedForm && (
            <div className="space-y-4">
              <div
                role="status"
                className="rounded-xl border border-success/20 bg-success/10 p-4 text-success"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {successMessage || 'Your book draft is saved.'}
                    </p>
                    <p className="mt-1 text-sm">
                      {submittedBook ? (
                        <>
                          Status: <span className="font-semibold">Pending review</span>.
                          Your book has been submitted for admin verification.
                        </>
                      ) : (
                        <>
                          Status: <span className="font-semibold">Draft</span>.
                          Your book has not been submitted for verification.
                        </>
                      )}
                    </p>
                    <p className="mt-1 break-all text-xs">
                      Book ID: {createdBook.id}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-secondary">Book title</p>
                  <p className="mt-1 font-semibold">{savedForm.title}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-secondary">Authors</p>
                  <p className="mt-1 text-sm">
                    {authors
                      .filter((author) => savedForm.authorIds.includes(author.id))
                      .map((author) => author.name)
                      .join(', ') || `${savedForm.authorIds.length} selected`}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-secondary">Categories</p>
                  <p className="mt-1 text-sm">
                    {categories
                      .filter((category) => savedForm.categoryIds.includes(category.id))
                      .map((category) => category.name)
                      .join(', ') || `${savedForm.categoryIds.length} selected`}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-secondary">Price</p>
                  <p className="mt-1 text-sm">
                    ₹{savedForm.price}
                    {savedForm.salePrice ? ` · Sale ₹${savedForm.salePrice}` : ''}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-secondary">Language</p>
                  <p className="mt-1 text-sm">{savedForm.language}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-secondary">Reader preview</p>
                  <p className="mt-1 text-sm">
                    {savedForm.previewText ? 'Added' : 'Not provided'}
                  </p>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <p className="text-xs font-medium text-secondary">Description</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-primary">
                  {savedForm.description}
                </p>
              </div>
            </div>
          )}

          {/* Initial creation form and edit form share the same controlled fields. */}
          {(!createdBook || (isBookDetailsExpanded && !submittedBook)) && (
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-xl border border-error/20 bg-error/10 p-4 text-error"
                >
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <p className="text-sm">{submitError}</p>
                </div>
              )}

              <div className="space-y-5">
                <BookInformationForm
                  title={form.title}
                  description={form.description}
                  titleError={errors.title}
                  descriptionError={errors.description}
                  onTitleChange={(value) => updateField('title', value)}
                  onDescriptionChange={(value) => updateField('description', value)}
                />

                <AuthorSelection
                  authors={authors}
                  selectedAuthorIds={form.authorIds}
                  isLoading={isLoadingAuthors}
                  error={authorError}
                  fieldError={errors.authors}
                  onToggle={toggleAuthor}
                  onCreateClick={() => {
                    setAuthorFormError('')
                    setIsAuthorModalOpen(true)
                  }}
                  onRetry={handleRetryAuthors}
                />
              </div>

              <CategorySelection
                categories={categories}
                selectedCategoryIds={form.categoryIds}
                isLoading={isLoadingCategories}
                error={categoryError}
                fieldError={errors.categoryIds}
                onToggle={toggleCategory}
                onRetry={handleRetryCategories}
              />

              <BookPricingLanguageForm
                price={form.price}
                salePrice={form.salePrice}
                language={form.language}
                priceError={errors.price}
                salePriceError={errors.salePrice}
                languageError={errors.language}
                onPriceChange={(value) => updateField('price', value)}
                onSalePriceChange={(value) => updateField('salePrice', value)}
                onLanguageChange={(value) => updateField('language', value)}
              />

              <PreviewTextForm
                previewText={form.previewText}
                error={errors.previewText}
                onPreviewTextChange={(value) => updateField('previewText', value)}
              />

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                {createdBook ? (
                  <button
                    type="button"
                    onClick={cancelBookDetailsEdit}
                    disabled={isSubmitting || isDeletingBook}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 py-3 font-medium transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                    Cancel editing
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={resetForm}
                    disabled={isSubmitting || isDeletingBook}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 py-3 font-medium transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                    Reset form
                  </button>
                )}

                <button
                  type="submit"
                  disabled={
                    isDeletingBook ||
                    isSubmitting ||
                    isLoadingCategories ||
                    Boolean(categoryError) ||
                    categories.length === 0
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      {createdBook ? 'Saving changes...' : 'Creating draft...'}
                    </>
                  ) : (
                    <>
                      {createdBook ? <CheckCircle className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      {createdBook ? 'Save changes' : 'Create draft & Continue '}
                    </>
                  )}
                </button>
              </div>

              {!createdBook && (
                <p className="text-center text-xs text-secondary">
                  Your book will be saved as a draft.You can upload the book media and chapter after creting draft.
                  Creating draft does not publish it.
                </p>
              )}
            </form>
          )}
        </section>

        {/* Step 2 and Step 3 remain available until the draft is submitted. */}
        {createdBook && !submittedBook && (
          <div ref={bookMediaStepRef} className="scroll-mt-6">
            <BookMediaManagement
              bookId={createdBook.id}
              onRequiredAssetsChange={handleRequiredBookAssetsChange}
            />
          </div>
        )}

        {createdBook && !submittedBook && (
          <BookChapterManagement
            bookId={createdBook.id}
            onChapterCompletionChange={handleChapterCompletionChange}
          />
        )}

        {/* Final step: submit this draft for admin verification. */}
        {createdBook && !submittedBook && (
          <section className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-7">
            <div className="mb-5">
              <p className="text-sm font-medium text-accent">Final step</p>
              <h2 className="mt-1 text-xl font-semibold">Submit for admin verification</h2>
              <p className="mt-2 max-w-2xl text-sm text-secondary">
                Once submitted, an admin will review your book information, cover,
                promotional media and chapters. The admin may approve or reject the
                submission. A rejected book can be corrected and submitted again.
              </p>
            </div>

            <div className="mb-5 grid gap-3 sm:grid-cols-2">
              {([
                ['Book cover image', bookAssetStatus.coverImage],
                ['Promotional video', bookAssetStatus.promotionalVideo],
                ['Promotional audio preview', bookAssetStatus.audioPreview],
                [
                  `Chapters (${chapterCompletion.complete}/${chapterCompletion.total} complete)`,
                  allChaptersComplete,
                ],
              ] as Array<[string, boolean]>).map(([label, complete]) => (
                <div key={label} className="flex items-center gap-2 rounded-lg border border-border bg-background p-3 text-sm">
                  {complete ? (
                    <CheckCircle className="h-4 w-4 shrink-0 text-success" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-warning" />
                  )}
                  <span>{label}</span>
                  <span className={`ml-auto text-xs font-medium ${complete ? 'text-success' : 'text-secondary'}`}>
                    {complete ? 'Complete' : 'Required'}
                  </span>
                </div>
              ))}
            </div>

            {submissionError && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-error/20 bg-error/10 p-4 text-sm text-error">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{submissionError}</p>
              </div>
            )}

            {draftActionError && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-error/20 bg-error/10 p-4 text-sm text-error">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{draftActionError}</p>
              </div>
            )}

            <div className="border-t border-border pt-5">
              <p className="mb-4 text-xs text-secondary">
                Your book remains a draft until you submit it. Submission does not publish it.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => void handleSaveAsDraft()}
                    disabled={isDeletingBook || isSavingDraft || isSubmitting || isSubmittingForReview}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-3 font-medium transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSavingDraft ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        Saving draft...
                      </>
                    ) : (
                      'Save book as draft'
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDeleteBook()}
                    disabled={isDeletingBook || isSavingDraft || isSubmitting || isSubmittingForReview}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-error/30 px-5 py-3 font-medium text-error transition hover:bg-error/5 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    {isDeletingBook ? 'Deleting book…' : 'Delete book'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSubmitForVerification()}
                  disabled={
                    isDeletingBook ||
                    isSubmittingForReview ||
                    isSavingDraft ||
                    isSubmitting ||
                    !allRequiredBookAssetsComplete ||
                    !allChaptersComplete
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmittingForReview ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Submitting for verification...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-4 w-4" />
                      Submit book for verification
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>
        )}

        {submittedBook && (
          <section role="status" className="mt-6 rounded-2xl border border-success/20 bg-success/10 p-5 text-success sm:p-7">
            <div className="flex items-start gap-3">
              <CheckCircle className="mt-0.5 h-6 w-6 shrink-0" />
              <div className="min-w-0">
                <h2 className="text-xl font-semibold">Book submitted successfully</h2>
                <p className="mt-2 text-sm">
                  <span className="font-semibold">{submittedBook.title}</span> is now
                  pending admin verification. An admin will review its details and
                  uploaded content, then approve or reject the submission.
                </p>
                <p className="mt-2 text-sm">
                  Status: <span className="font-semibold">Pending review</span>
                </p>
                <p className="mt-1 break-all text-xs">Book ID: {submittedBook.id}</p>
                <p className="mt-3 text-sm">
                  If the book is rejected, you can make the requested corrections and
                  submit it again.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Create author modal */}
        {isBookDetailsExpanded && isAuthorModalOpen && (
            <CreateAuthorModal
              authorName={authorName}
              authorOrigin={authorOrigin}
              authorBio={authorBio}
              authorFormError={authorFormError}
              isCreatingAuthor={isCreatingAuthor}
              onNameChange={setAuthorName}
              onOriginChange={setAuthorOrigin}
              onBioChange={setAuthorBio}
              onSubmit={handleCreateAuthor}
              onClose={() => setIsAuthorModalOpen(false)}
            />
          )}
      </div>
    </main>
  )
}
