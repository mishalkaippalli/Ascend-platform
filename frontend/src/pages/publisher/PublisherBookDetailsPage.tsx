import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { isAxiosError } from 'axios'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Pencil,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react'

import {
  getBookCategories,
  getPublisherBookDetails,
  deleteBook,
  submitBook,
  updateBook,
} from '../../services/publisher/bookService'
import {
  createAuthor,
  getMyAuthors,
} from '../../services/publisher/authorService'

import type { Author, CreateAuthorDTO } from '../../types/author'
import type { PublicCategory } from '../../types/category'
import type { CreateBookDTO } from '../../types/book'
import type {
  PublisherBookDetails,
  PublisherBookStatus,
} from '../../types/publisherBook'

import AuthorSelection from '../../components/publisher/books/AuthorSelection'
import BookInformationForm from '../../components/publisher/books/BookInformationForm'
import BookPricingLanguageForm from '../../components/publisher/books/BookPricingLanguageForm'
import CategorySelection from '../../components/publisher/books/CategorySelection'
import CreateAuthorModal from '../../components/publisher/books/CreateAuthorModal'
import PreviewTextForm from '../../components/publisher/books/PreviewTextForm'
import BookMediaManagement from '../../components/publisher/books/BookMediaManagement'
import BookChapterManagement from '../../components/publisher/books/BookChapterManagement'

const statusLabels: Record<PublisherBookStatus, string> = {
  draft: 'Draft',
  pending_review: 'Under review',
  approved: 'Verified · Awaiting publication',
  rejected: 'Rejected',
  published: 'Published',
}

const statusStyles: Record<PublisherBookStatus, string> = {
  draft: 'border border-border bg-background text-secondary',
  pending_review: 'bg-accent-soft text-accent',
  approved: 'bg-accent-soft text-primary',
  rejected: 'border border-border bg-surface text-primary',
  published: 'bg-accent-soft text-accent',
}

const statusDescriptions: Record<PublisherBookStatus, string> = {
  draft: 'You can continue editing before submitting it for verification.',
  pending_review: 'Your book is awaiting admin verification.',
  approved: 'The verifying admin can now publish it.',
  rejected: 'Make the requested changes and submit it again when ready.',
  published: 'Your book has been published.',
}

interface BookFormState {
  title: string
  description: string
  authorIds: string[]
  categoryIds: string[]
  price: string
  salePrice: string
  language: string
  previewText: string
}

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

interface BookAssetStatus {
  coverImage: boolean
  promotionalVideo: boolean
  audioPreview: boolean
}

interface ChapterCompletionStatus {
  total: number
  complete: number
  verificationFailed?: number
}

const initialBookAssetStatus: BookAssetStatus = {
  coverImage: false,
  promotionalVideo: false,
  audioPreview: false,
}

const initialChapterCompletion: ChapterCompletionStatus = {
  total: 0,
  complete: 0,
  verificationFailed: 0,
}

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message

    if (typeof message === 'string' && message.trim()) {
      return message
    }

    if (!error.response) {
      return 'Unable to connect to the server. Please check your connection.'
    }

    if (error.response.status === 401) {
      return 'Your session may have expired. Please sign in again.'
    }

    if (error.response.status === 403) {
      return 'You do not have permission to perform this action.'
    }
  }

  return fallback
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(price)
}

function formatDate(date: string): string {
  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) {
    return '—'
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsedDate)
}

function mapBookToForm(book: PublisherBookDetails): BookFormState {
  return {
    title: book.title,
    description: book.description,
    authorIds: [...book.authorIds],
    categoryIds: [...book.categoryIds],
    price: String(book.price),
    salePrice: book.salePrice === null ? '' : String(book.salePrice),
    language: book.language,
    previewText: book.previewText,
  }
}

function cloneForm(form: BookFormState): BookFormState {
  return {
    ...form,
    authorIds: [...form.authorIds],
    categoryIds: [...form.categoryIds],
  }
}

function areBookFormsEqual(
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

function validateBookForm(
  form: BookFormState,
  existingSalePrice: number | null,
): BookFormErrors {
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
  } else if (existingSalePrice !== null) {
    // The current API does not support explicitly clearing an existing sale price.
    nextErrors.salePrice =
      'Removing an existing sale price is not supported yet. Keep the current sale price for now.'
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

function PublisherBookDetailsPage() {
  const { bookId } = useParams<{ bookId: string }>()
  const navigate = useNavigate()

  const [book, setBook] = useState<PublisherBookDetails | null>(null)
  const [isLoadingBook, setIsLoadingBook] = useState(true)
  const [bookError, setBookError] = useState('')
  const [bookRetryKey, setBookRetryKey] = useState(0)

  const [authors, setAuthors] = useState<Author[]>([])
  const [isLoadingAuthors, setIsLoadingAuthors] = useState(true)
  const [authorError, setAuthorError] = useState('')
  const [authorRetryKey, setAuthorRetryKey] = useState(0)

  const [categories, setCategories] = useState<PublicCategory[]>([])
  const [isLoadingCategories, setIsLoadingCategories] = useState(true)
  const [categoryError, setCategoryError] = useState('')
  const [categoryRetryKey, setCategoryRetryKey] = useState(0)

  const [form, setForm] = useState<BookFormState | null>(null)
  const [savedForm, setSavedForm] = useState<BookFormState | null>(null)
  const [errors, setErrors] = useState<BookFormErrors>({})
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveSuccess, setSaveSuccess] = useState('')
  const [isBookDetailsExpanded, setIsBookDetailsExpanded] = useState(false)

  const [isSavingDraft, setIsSavingDraft] = useState(false)
  const [isSubmittingForReview, setIsSubmittingForReview] = useState(false)
  const [submissionError, setSubmissionError] = useState('')
  const [submissionSuccess, setSubmissionSuccess] = useState('')
  const [isDeletingBook, setIsDeletingBook] = useState(false)
  const deletePending = useRef(false)

  const [bookAssetStatus, setBookAssetStatus] =
    useState<BookAssetStatus>(initialBookAssetStatus)
  const [isBookAssetStatusReady, setIsBookAssetStatusReady] = useState(false)

  const [chapterCompletion, setChapterCompletion] =
    useState<ChapterCompletionStatus>(initialChapterCompletion)
  const [isChapterCompletionReady, setIsChapterCompletionReady] = useState(false)

  // New-author modal state.
  const [isAuthorModalOpen, setIsAuthorModalOpen] = useState(false)
  const [isCreatingAuthor, setIsCreatingAuthor] = useState(false)
  const [authorName, setAuthorName] = useState('')
  const [authorOrigin, setAuthorOrigin] = useState('')
  const [authorBio, setAuthorBio] = useState('')
  const [authorFormError, setAuthorFormError] = useState('')

  // These callbacks stay stable so child effects do not reload unnecessarily.
  const handleRequiredBookAssetsChange = useCallback(
    (status: BookAssetStatus) => {
      setBookAssetStatus(status)
      setIsBookAssetStatusReady(true)
    },
    [],
  )

  const handleChapterCompletionChange = useCallback(
    (status: ChapterCompletionStatus) => {
      setChapterCompletion({
        total: status.total,
        complete: status.complete,
        verificationFailed: status.verificationFailed ?? 0,
      })
      setBook((current) =>
        current ? { ...current, totalChapters: status.total } : current,
      )
      setIsChapterCompletionReady(true)
    },
    [],
  )

  // Load the selected book and initialize its editable form state.
  useEffect(() => {
    let isActive = true

    async function loadBook() {
      if (!bookId) {
        setBook(null)
        setForm(null)
        setSavedForm(null)
        setBookError('A valid book ID was not provided.')
        setIsLoadingBook(false)
        return
      }

      setIsLoadingBook(true)
      setBookError('')
      setBook(null)
      setForm(null)
      setSavedForm(null)
      setBookAssetStatus(initialBookAssetStatus)
      setIsBookAssetStatusReady(false)
      setChapterCompletion(initialChapterCompletion)
      setIsChapterCompletionReady(false)

      try {
        const result = await getPublisherBookDetails(bookId)

        if (isActive) {
          const initialForm = mapBookToForm(result)
          setBook(result)
          setForm(initialForm)
          setSavedForm(cloneForm(initialForm))
        }
      } catch (error: unknown) {
        if (isActive) {
          setBookError(
            getApiErrorMessage(
              error,
              'Unable to load this book. Please try again.',
            ),
          )
        }
      } finally {
        if (isActive) {
          setIsLoadingBook(false)
        }
      }
    }

    void loadBook()

    return () => {
      isActive = false
    }
  }, [bookId, bookRetryKey])

  // Load authors independently so the book details are not blocked by this request.
  useEffect(() => {
    let isActive = true

    async function loadAuthors() {
      setIsLoadingAuthors(true)
      setAuthorError('')

      try {
        const result = await getMyAuthors()

        if (isActive) {
          setAuthors(result)
        }
      } catch (error: unknown) {
        if (isActive) {
          setAuthorError(
            getApiErrorMessage(error, 'Unable to load your authors.'),
          )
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
  }, [authorRetryKey])

  // Load active categories independently of the other requests.
  useEffect(() => {
    let isActive = true

    async function loadCategories() {
      setIsLoadingCategories(true)
      setCategoryError('')

      try {
        const result = await getBookCategories()

        if (isActive) {
          setCategories(result)
        }
      } catch (error: unknown) {
        if (isActive) {
          setCategoryError(
            getApiErrorMessage(error, 'Unable to load categories.'),
          )
        }
      } finally {
        if (isActive) {
          setIsLoadingCategories(false)
        }
      }
    }

    void loadCategories()

    return () => {
      isActive = false
    }
  }, [categoryRetryKey])

  function updateField(
    field:
      | 'title'
      | 'description'
      | 'price'
      | 'salePrice'
      | 'language'
      | 'previewText',
    value: string,
  ) {
    setForm((current) =>
      current ? { ...current, [field]: value } : current,
    )
    setErrors((current) => ({ ...current, [field]: undefined }))
    setSaveError('')
    setSaveSuccess('')
  }

  function toggleAuthor(authorId: string) {
    if (!form) return

    const isSelected = form.authorIds.includes(authorId)

    if (!isSelected && form.authorIds.length >= 20) {
      setErrors((current) => ({
        ...current,
        authors: 'You can select a maximum of 20 authors.',
      }))
      return
    }

    setForm((current) => {
      if (!current) return current

      return {
        ...current,
        authorIds: isSelected
          ? current.authorIds.filter((id) => id !== authorId)
          : [...current.authorIds, authorId],
      }
    })
    setErrors((current) => ({ ...current, authors: undefined }))
    setSaveError('')
    setSaveSuccess('')
  }

  function toggleCategory(categoryId: string) {
    setForm((current) => {
      if (!current) return current

      return {
        ...current,
        categoryIds: current.categoryIds.includes(categoryId)
          ? current.categoryIds.filter((id) => id !== categoryId)
          : [...current.categoryIds, categoryId],
      }
    })
    setErrors((current) => ({ ...current, categoryIds: undefined }))
    setSaveError('')
    setSaveSuccess('')
  }

  function validateForm(): BookFormErrors {
    if (!form || !book) return {}
    return validateBookForm(form, book.salePrice)
  }

  // Save only the book information section. Media and chapters are persisted
  // by their own managers after each successful upload or chapter save.
  async function persistBookInformation(): Promise<boolean> {
    if (isDeletingBook || !book || !form || isSaving || isSubmittingForReview) return false

    setSaveError('')
    setSaveSuccess('')
    setSubmissionError('')

    const validationErrors = validateForm()
    setErrors(validationErrors)

    if (Object.keys(validationErrors).length > 0) {
      setIsBookDetailsExpanded(true)
      return false
    }

    const currentForm = cloneForm(form)
    const hasChanges = !savedForm || !areBookFormsEqual(currentForm, savedForm)

    // Avoid an unnecessary PATCH request when the publisher has not changed
    // any book information.
    if (!hasChanges) {
      setIsBookDetailsExpanded(false)
      return true
    }

    const payload: CreateBookDTO = {
      title: currentForm.title.trim(),
      description: currentForm.description.trim(),
      authorIds: [...currentForm.authorIds],
      categoryIds: [...currentForm.categoryIds],
      price: Number(currentForm.price),
      language: currentForm.language.trim(),
      previewText: currentForm.previewText.trim(),
    }

    if (currentForm.salePrice.trim()) {
      payload.salePrice = Number(currentForm.salePrice)
    }

    setIsSaving(true)

    try {
      const result = await updateBook(book.id, payload)

      setBook((current) =>
        current
          ? {
              ...current,
              title: result.title,
              slug: result.slug,
              description: currentForm.description,
              authorIds: [...currentForm.authorIds],
              categoryIds: [...currentForm.categoryIds],
              price: Number(currentForm.price),
              salePrice: currentForm.salePrice.trim()
                ? Number(currentForm.salePrice)
                : current.salePrice,
              language: currentForm.language.trim(),
              previewText: currentForm.previewText,
              status: result.status,
              updatedAt: result.updatedAt,
            }
          : current,
      )

      setForm(cloneForm(currentForm))
      setSavedForm(cloneForm(currentForm))
      setErrors({})
      setSaveSuccess('Book information saved successfully.')
      setIsBookDetailsExpanded(false)
      return true
    } catch (error: unknown) {
      setSaveError(
        getApiErrorMessage(
          error,
          'Unable to save book information. Please try again.',
        ),
      )
      setIsBookDetailsExpanded(true)
      return false
    } finally {
      setIsSaving(false)
    }
  }

  function handleCancelChanges() {
    if (!savedForm || isSaving) return

    setForm(cloneForm(savedForm))
    setErrors({})
    setSaveError('')
    setSaveSuccess('')
    setIsBookDetailsExpanded(false)
  }

  async function handleSaveAsDraft() {
    if (isDeletingBook || isSavingDraft || isSaving || isSubmittingForReview) return

    setIsSavingDraft(true)
    setSubmissionError('')

    try {
      const saved = await persistBookInformation()

      if (saved) {
        navigate('/publisher/books')
      }
    } finally {
      setIsSavingDraft(false)
    }
  }

  async function handleSubmitForVerification() {
    if (isDeletingBook || isSubmittingForReview || isSaving || isSavingDraft || !book) return

    setSubmissionError('')
    setSubmissionSuccess('')

    if (!isBookAssetStatusReady || !isChapterCompletionReady) {
      setSubmissionError(
        'Please wait while we verify the required book media and chapter content.',
      )
      return
    }

    const missingRequirements: string[] = []

    if (!bookAssetStatus.coverImage) {
      missingRequirements.push('book cover image')
    }
    if (!bookAssetStatus.promotionalVideo) {
      missingRequirements.push('promotional video')
    }
    if (!bookAssetStatus.audioPreview) {
      missingRequirements.push('promotional audio preview')
    }
    if (chapterCompletion.total === 0) {
      missingRequirements.push('at least one chapter')
    } else if ((chapterCompletion.verificationFailed ?? 0) > 0) {
      missingRequirements.push(
        'verification of all chapter content and media (refresh the page and check again)',
      )
    } else if (chapterCompletion.complete !== chapterCompletion.total) {
      missingRequirements.push('saved reading content, audio and video for every chapter')
    }

    if (missingRequirements.length > 0) {
      setSubmissionError(
        `Complete the following before submitting: ${missingRequirements.join(', ')}.`,
      )
      return
    }

    // Persist unsaved book details first. The backend submit endpoint remains
    // authoritative for media and chapter completeness.
    const saved = await persistBookInformation()
    if (!saved) return

    setIsSubmittingForReview(true)

    try {
      const result = await submitBook(book.id)

      setBook((current) =>
        current
          ? {
              ...current,
              status: result.status,
              submittedAt: result.submittedAt,
              submissionCount: result.submissionCount,
              reviewedAt: null,
              rejectionReason: null,
            }
          : current,
      )
      setIsBookDetailsExpanded(false)
      setSubmissionSuccess(
        `"${result.title}" was submitted successfully for verification.`,
      )
    } catch (error: unknown) {
      setSubmissionError(
        getApiErrorMessage(
          error,
          'Unable to submit this book. Please check the book information, media and chapters.',
        ),
      )
    } finally {
      setIsSubmittingForReview(false)
    }
  }

  async function handleDeleteBook() {
    if (!book || isSaving || isSavingDraft || isSubmittingForReview || deletePending.current) return

    deletePending.current = true
    setIsDeletingBook(true)
    setSubmissionError('')
    setSubmissionSuccess('')

    try {
      await deleteBook(book.id)
      navigate('/publisher/books', { replace: true })
    } catch (error) {
      setSubmissionError(getApiErrorMessage(error, 'Unable to delete this book.'))
      deletePending.current = false
      setIsDeletingBook(false)
    }
  }

  async function handleCreateAuthor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isCreatingAuthor || !form) return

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
        if (current.some((author) => author.id === newAuthor.id)) {
          return current
        }
        return [...current, newAuthor]
      })

      setForm((current) => {
        if (!current) return current
        if (current.authorIds.includes(newAuthor.id)) return current
        return {
          ...current,
          authorIds: [...current.authorIds, newAuthor.id],
        }
      })

      setErrors((current) => ({ ...current, authors: undefined }))
      setSaveError('')
      setSaveSuccess('')
      setAuthorName('')
      setAuthorOrigin('')
      setAuthorBio('')
      setIsAuthorModalOpen(false)
    } catch (error: unknown) {
      setAuthorFormError(
        getApiErrorMessage(error, 'Unable to create author.'),
      )
    } finally {
      setIsCreatingAuthor(false)
    }
  }

  function handleCloseAuthorModal() {
    if (isCreatingAuthor) return
    setIsAuthorModalOpen(false)
    setAuthorFormError('')
  }

  if (isLoadingBook) {
    return (
      <main className="min-h-screen bg-background text-primary">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-border bg-surface p-12 text-center">
            <RefreshCw className="mx-auto h-7 w-7 animate-spin text-accent" />
            <p className="mt-4 text-sm text-secondary">Loading book details...</p>
          </div>
        </div>
      </main>
    )
  }

  if (bookError || !book) {
    return (
      <main className="min-h-screen bg-background text-primary">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
          <Link
            to="/publisher/books"
            className="inline-flex items-center gap-2 text-sm font-medium text-secondary transition hover:text-accent"
          >
            <ArrowLeft size={17} />
            Back to My Books
          </Link>

          <div className="mt-8 rounded-2xl border border-border bg-surface p-8 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-muted" />
            <h1 className="mt-4 text-lg font-semibold">Unable to open this book</h1>
            <p role="alert" className="mt-2 text-sm text-secondary">
              {bookError || 'The requested book could not be found.'}
            </p>
            <button
              type="button"
              onClick={() => setBookRetryKey((current) => current + 1)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-background transition hover:opacity-90"
            >
              <RefreshCw size={16} />
              Try again
            </button>
          </div>
        </div>
      </main>
    )
  }

  const summaryForm = savedForm ?? (form ? cloneForm(form) : null)
  const summaryAuthorIds = summaryForm?.authorIds ?? book.authorIds
  const summaryCategoryIds = summaryForm?.categoryIds ?? book.categoryIds
  const selectedAuthors = authors.filter((author) =>
    summaryAuthorIds.includes(author.id),
  )
  const selectedCategories = categories.filter((category) =>
    summaryCategoryIds.includes(category.id),
  )
  const isEditable = book.status === 'draft' || book.status === 'rejected'

  const allRequiredBookAssetsComplete =
    bookAssetStatus.coverImage &&
    bookAssetStatus.promotionalVideo &&
    bookAssetStatus.audioPreview

  const allChaptersComplete =
    chapterCompletion.total > 0 &&
    chapterCompletion.complete === chapterCompletion.total &&
    (chapterCompletion.verificationFailed ?? 0) === 0

  const isSubmissionChecklistReady =
    isBookAssetStatusReady && isChapterCompletionReady

  const canSubmitForVerification =
    isSubmissionChecklistReady &&
    allRequiredBookAssetsComplete &&
    allChaptersComplete

  const submissionChecklistItems: Array<{
    id: string
    label: string
    isReady: boolean
    isComplete: boolean
  }> = [
    {
      id: 'coverImage',
      label: 'Book cover image',
      isReady: isBookAssetStatusReady,
      isComplete: bookAssetStatus.coverImage,
    },
    {
      id: 'promotionalVideo',
      label: 'Promotional video',
      isReady: isBookAssetStatusReady,
      isComplete: bookAssetStatus.promotionalVideo,
    },
    {
      id: 'audioPreview',
      label: 'Promotional audio preview',
      isReady: isBookAssetStatusReady,
      isComplete: bookAssetStatus.audioPreview,
    },
    {
      id: 'chapters',
      label: `Chapters (${chapterCompletion.complete}/${chapterCompletion.total} complete)`,
      isReady: isChapterCompletionReady,
      isComplete: allChaptersComplete,
    },
  ]

  return (
    <main className="min-h-screen bg-background text-primary">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <Link
          to="/publisher/books"
          className="inline-flex items-center gap-2 text-sm font-medium text-secondary transition hover:text-accent"
        >
          <ArrowLeft size={17} />
          Back to My Books
        </Link>

        {/* Page heading */}
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-medium text-accent">Publisher Workspace</p>
            <h1 className="mt-2 font-serif text-3xl sm:text-4xl">Manage Book</h1>
            <p className="mt-2 text-secondary">
              View and manage your book information, media and chapters.
            </p>
          </div>

          <span
            className={`inline-flex w-fit items-center rounded-full px-3 py-1.5 text-sm font-semibold ${statusStyles[book.status]}`}
          >
            {statusLabels[book.status]}
          </span>
        </div>

        {/* Step 1: show the saved information first, then expand it for editing. */}
        <section className="mt-8 rounded-2xl border border-border bg-surface p-5 sm:p-7">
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
                  Review your saved book details or expand this section to edit them.
                </p>
              </div>
            </div>

            {isEditable && (
              <button
                type="button"
                onClick={() => {
                  if (isBookDetailsExpanded) {
                    handleCancelChanges()
                  } else {
                    setSaveError('')
                    setSaveSuccess('')
                    setIsBookDetailsExpanded(true)
                  }
                }}
                disabled={isDeletingBook || isSaving || isSavingDraft || isSubmittingForReview}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-medium transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isBookDetailsExpanded ? (
                  <>
                    <ChevronUp className="h-4 w-4" />
                    Cancel editing
                  </>
                ) : (
                  <>
                    <Pencil className="h-4 w-4" />
                    Edit details
                    <ChevronDown className="h-4 w-4" />
                  </>
                )}
              </button>
            )}
          </div>

          {!isBookDetailsExpanded && summaryForm && (
            <div className="space-y-4">
              <div
                role="status"
                className="rounded-xl border border-success/20 bg-success/10 p-4 text-success"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {saveSuccess || 'Your book information is saved.'}
                    </p>
                    <p className="mt-1 text-sm">
                      Status: <span className="font-semibold">{statusLabels[book.status]}</span>.
                      {' '}{statusDescriptions[book.status]}
                    </p>
                    <p className="mt-1 break-all text-xs">Book ID: {book.id}</p>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-secondary">Book title</p>
                  <p className="mt-1 font-semibold">{summaryForm.title}</p>
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-medium text-secondary">Authors</p>
                  <p className="mt-1 text-sm">
                    {isLoadingAuthors
                      ? 'Loading authors...'
                      : selectedAuthors.map((author) => author.name).join(', ') ||
                        `${summaryForm.authorIds.length} selected`}
                  </p>
                  {authorError && (
                    <button
                      type="button"
                      onClick={() => setAuthorRetryKey((current) => current + 1)}
                      className="mt-1 text-xs font-medium text-accent hover:underline"
                    >
                      Retry loading authors
                    </button>
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-medium text-secondary">Categories</p>
                  <p className="mt-1 text-sm">
                    {isLoadingCategories
                      ? 'Loading categories...'
                      : selectedCategories.map((category) => category.name).join(', ') ||
                        `${summaryForm.categoryIds.length} selected`}
                  </p>
                  {categoryError && (
                    <button
                      type="button"
                      onClick={() => setCategoryRetryKey((current) => current + 1)}
                      className="mt-1 text-xs font-medium text-accent hover:underline"
                    >
                      Retry loading categories
                    </button>
                  )}
                </div>

                <div>
                  <p className="text-xs font-medium text-secondary">Price</p>
                  <p className="mt-1 text-sm">
                    {formatPrice(Number(summaryForm.price))}
                    {summaryForm.salePrice.trim()
                      ? ` · Sale ${formatPrice(Number(summaryForm.salePrice))}`
                      : ''}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-secondary">Language</p>
                  <p className="mt-1 text-sm">{summaryForm.language}</p>
                </div>

                <div>
                  <p className="text-xs font-medium text-secondary">Reader preview</p>
                  <p className="mt-1 text-sm">
                    {summaryForm.previewText
                      ? `${summaryForm.previewText.length} characters added`
                      : 'Not provided'}
                  </p>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <p className="text-xs font-medium text-secondary">Description</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-primary">
                  {summaryForm.description}
                </p>
              </div>

              <div className="border-t border-border pt-4">
                <p className="text-xs font-medium text-secondary">Reader preview text</p>
                <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-sm text-secondary">
                  {summaryForm.previewText || 'No preview text added.'}
                </p>
              </div>
            </div>
          )}

          {isEditable && isBookDetailsExpanded && form && (
            <div className="space-y-6">
              {saveError && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-xl border border-error/20 bg-error/10 p-4 text-sm text-error"
                >
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <p>{saveError}</p>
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
                  onRetry={() => setAuthorRetryKey((current) => current + 1)}
                />
              </div>

              <CategorySelection
                categories={categories}
                selectedCategoryIds={form.categoryIds}
                isLoading={isLoadingCategories}
                error={categoryError}
                fieldError={errors.categoryIds}
                onToggle={toggleCategory}
                onRetry={() => setCategoryRetryKey((current) => current + 1)}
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

            </div>
          )}

          {isEditable && isBookDetailsExpanded && !form && (
            <div className="py-8 text-center">
              <RefreshCw className="mx-auto animate-spin text-accent" />
              <p className="mt-3 text-sm text-secondary">Preparing book information...</p>
            </div>
          )}
        </section>

        {/* Show reviewer feedback for rejected books. */}
        {book.status === 'rejected' && (
          <section className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-7">
            <h2 className="font-semibold">Admin feedback</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-secondary">
              {book.rejectionReason?.trim() || 'No rejection reason was provided.'}
            </p>
          </section>
        )}

        {/* Existing assets are initialized from the signed URLs returned by the book details API. */}
        <BookMediaManagement
          key={`${book.id}-media`}
          bookId={book.id}
          initialAssets={{
            coverImage: book.coverImage ?? null,
            promotionalVideo: book.promotionalVideo ?? null,
            audioPreview: book.audioPreview ?? null,
          }}
          readOnly={!isEditable}
          onRequiredAssetsChange={handleRequiredBookAssetsChange}
        />

        {/* The chapter manager loads chapter summaries and retrieves full content on Edit. */}
        <BookChapterManagement
          key={`${book.id}-chapters`}
          bookId={book.id}
          readOnly={!isEditable}
          onChapterCompletionChange={handleChapterCompletionChange}
        />

        {/* Final review checklist and actions for draft and rejected books. */}
        {isEditable && (
          <section className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-7">
            <div className="mb-5">
              <p className="text-sm font-medium text-accent">Final step</p>
              <h2 className="mt-1 text-xl font-semibold">
                Submit for admin verification
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-secondary">
                Once submitted, an admin will review your book information, cover,
                promotional media and chapters. The admin may approve or reject the
                submission. A rejected book can be corrected and submitted again.
              </p>
            </div>

            <div className="mb-5 grid gap-3 sm:grid-cols-2" aria-live="polite">
              {submissionChecklistItems.map((item) => {
                const complete = item.isReady && item.isComplete

                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-lg border border-border bg-background p-3 text-sm"
                  >
                    {complete ? (
                      <CheckCircle className="h-4 w-4 shrink-0 text-success" />
                    ) : item.isReady ? (
                      <AlertCircle className="h-4 w-4 shrink-0 text-warning" />
                    ) : (
                      <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-secondary" />
                    )}

                    <span>{item.label}</span>
                    <span
                      className={`ml-auto text-xs font-medium ${
                        complete
                          ? 'text-success'
                          : item.isReady
                            ? 'text-secondary'
                            : 'text-secondary'
                      }`}
                    >
                      {!item.isReady
                        ? 'Checking...'
                        : complete
                          ? 'Complete'
                          : 'Required'}
                    </span>
                  </div>
                )
              })}
            </div>

            {isChapterCompletionReady && (chapterCompletion.verificationFailed ?? 0) > 0 && (
              <p role="alert" className="mb-4 text-sm text-warning">
                We could not verify {chapterCompletion.verificationFailed ?? 0} chapter(s).
                Refresh this page and check the affected chapters before submitting.
              </p>
            )}

            {submissionError && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-xl border border-error/20 bg-error/10 p-4 text-sm text-error"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{submissionError}</p>
              </div>
            )}

            <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-secondary">
                Your book remains a draft until you submit it. Submission does not publish it.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void handleSaveAsDraft()}
                  disabled={isDeletingBook || isSaving || isSavingDraft || isSubmittingForReview}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-5 py-3 text-sm font-semibold transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSavingDraft ? (
                    <RefreshCw size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}
                  {book.status === 'rejected' ? 'Save changes' : 'Save book as draft'}
                </button>

                <button
                  type="button"
                  onClick={() => void handleDeleteBook()}
                  disabled={isDeletingBook || isSaving || isSavingDraft || isSubmittingForReview}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-error/30 px-5 py-3 text-sm font-medium text-error transition hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 size={17} />
                  {isDeletingBook ? 'Deleting book…' : 'Delete book'}
                </button>

                <button
                  type="button"
                  onClick={() => void handleSubmitForVerification()}
                  disabled={
                    isSaving ||
                    isSavingDraft ||
                    isDeletingBook ||
                    isSubmittingForReview ||
                    !canSubmitForVerification
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmittingForReview ? (
                    <RefreshCw size={17} className="animate-spin" />
                  ) : (
                    <CheckCircle size={17} />
                  )}
                  {isSubmittingForReview
                    ? 'Submitting for verification...'
                    : 'Submit book for verification'}
                </button>
              </div>
            </div>
          </section>
        )}

        {submissionSuccess && (
          <section
            role="status"
            className="mt-6 rounded-2xl border border-success/20 bg-success/10 p-5 text-success sm:p-7"
          >
            <div className="flex items-start gap-3">
              <CheckCircle className="mt-0.5 h-6 w-6 shrink-0" />
              <div className="min-w-0">
                <h2 className="text-xl font-semibold">Book submitted successfully</h2>
                <p className="mt-2 text-sm">{submissionSuccess}</p>
                {book.submittedAt && (
                  <p className="mt-2 text-sm">
                    Submitted on {formatDate(book.submittedAt)}. Your book is now pending admin verification.
                  </p>
                )}
              </div>
            </div>
          </section>
        )}
      </div>

      {isEditable && isAuthorModalOpen && (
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
          onClose={handleCloseAuthorModal}
        />
      )}
    </main>
  )
}

export default PublisherBookDetailsPage
