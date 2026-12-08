
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'
import {
  RefreshCw,
  Building2,
  Mail,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  Eye,
  Search,
  XCircle,
  X,
} from 'lucide-react'

import RegistrationDocumentPreview from '../../components/publisher/RegistrationDocumentPreview'
import {
  getAdminPublishers,
  getPendingPublishers,
  approvePublisher,
  rejectPublisher,
  getPublisherRegistrationDocument,
  setPublisherAccountStatus,
} from '../../services/admin/publisherService'

import type {
  PendingPublisher,
  PublisherRegistrationDocument,
  PublisherType,
  PublisherVerificationStatus,
} from '../../types/publisherVerification'
import type { GetAdminPublishersParams, PublisherAccountStatus, PublisherAdminListItem, PublisherAdminListResult } from '../../types/publisher'

type PublisherAction = {
  publisherId: string
  action: 'approve' | 'reject' | 'account'
}

type DocumentPreview = {
  publisherId: string
  registrationDocument: PublisherRegistrationDocument
  returnFocusTo: HTMLButtonElement
  loadDocument: (signal: AbortSignal) => ReturnType<typeof getPublisherRegistrationDocument>
}

const documentButtonClass = 'inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-primary transition hover:bg-background focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50'
const directoryInputClass = 'w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-primary outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20'
const pageButtonClass = 'inline-flex items-center justify-center gap-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium transition hover:bg-background focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40'
const defaultDirectoryQuery: GetAdminPublishersParams = { page: 1, limit: 10 }
const publisherNameLinkClass = 'rounded underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-accent'

function AdminPublishersPage() {
  const [publishers, setPublishers] = useState<PendingPublisher[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Tracks the publisher and action currently being processed.
  const [activeAction, setActiveAction] = useState<PublisherAction | null>(null)
  const [documentPreview, setDocumentPreview] = useState<DocumentPreview | null>(null)
  const [openedDocuments, setOpenedDocuments] = useState<Record<string, string>>({})
  const [reviewedDocuments, setReviewedDocuments] = useState<Record<string, string>>({})
  const [accountPublisher, setAccountPublisher] = useState<PublisherAdminListItem | null>(null)
  const [accountError, setAccountError] = useState<string | null>(null)
  const accountDialog = useRef<HTMLDialogElement>(null)
  const accountTrigger = useRef<HTMLButtonElement>(null)
  const directorySearch = useRef<HTMLInputElement>(null)

  // Stores the publisher selected for rejection.
  const [publisherToReject, setPublisherToReject] =
    useState<PendingPublisher | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  const [directory, setDirectory] = useState<PublisherAdminListResult | null>(null)
  const [directoryQuery, setDirectoryQuery] = useState(defaultDirectoryQuery)
  const [searchInput, setSearchInput] = useState('')
  const [directoryRefresh, setDirectoryRefresh] = useState(0)

  const [isAllPublishersLoading, setIsAllPublishersLoading] =
    useState(true)

  const [allPublishersError, setAllPublishersError] =
    useState<string | null>(null)

  useEffect(() => {
    if (accountPublisher && accountDialog.current && !accountDialog.current.open) {
      accountDialog.current.showModal()
    }
    if (!accountPublisher && !activeAction && !isAllPublishersLoading && accountTrigger.current) {
      const focusTarget = document.getElementById(accountTrigger.current.id) ?? directorySearch.current
      focusTarget?.focus()
      accountTrigger.current = null
    }
  }, [accountPublisher, activeAction, isAllPublishersLoading])

  // Fetch pending publisher applications from the backend.
  const fetchPublishers = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)

      // The service already returns the publisher array.
      const publishers = await getPendingPublishers()
      setPublishers(publishers)
    } catch (error) {
      console.error('Failed to fetch pending publishers:', error)

      setError(
        axios.isAxiosError(error)
          ? error.response?.data?.message ??
              'Unable to load pending publisher applications.'
          : 'Unable to load pending publisher applications.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])


  useEffect(() => {
    const controller = new AbortController()

    async function loadDirectory() {
      setIsAllPublishersLoading(true)
      setAllPublishersError(null)

      try {
        const result = await getAdminPublishers(directoryQuery, controller.signal)
        if (controller.signal.aborted) return

        const lastPage = Math.max(1, result.pagination.totalPages)
        if (directoryQuery.page > lastPage) {
          setDirectoryQuery((current) => ({ ...current, page: lastPage }))
          return
        }

        setDirectory(result)
        setIsAllPublishersLoading(false)
      } catch (error) {
        if (controller.signal.aborted) return

        setAllPublishersError(
          axios.isAxiosError(error)
            ? error.response?.data?.message ?? 'Unable to load publishers.'
            : 'Unable to load publishers.',
        )
        setIsAllPublishersLoading(false)
      }
    }

    void loadDirectory()
    return () => controller.abort()
  }, [directoryQuery, directoryRefresh])

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      void fetchPublishers()
    }, 0)

    return () => clearTimeout(timeoutId)
  }, [fetchPublishers])

  function refreshDirectory() {
    setIsAllPublishersLoading(true)
    setDirectoryRefresh((current) => current + 1)
  }

  function handleDirectorySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setDirectoryQuery((current) => ({ ...current, page: 1, search: searchInput.trim() || undefined }))
  }

  function clearDirectoryFilters() {
    setSearchInput('')
    setDirectoryQuery(defaultDirectoryQuery)
  }

  // Format the submission date for display.
  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })

  // Extract a useful message from an API error.
  const getErrorMessage = (error: unknown, fallback: string) => {
    if (axios.isAxiosError(error)) {
      return error.response?.data?.message ?? fallback
    }

    return fallback
  }

  // Approve a publisher and remove the application from the pending list.
  const handleApprove = async (publisher: PendingPublisher) => {
    const documentId = publisher.registrationDocument?.id
    if (activeAction || !documentId || reviewedDocuments[publisher._id] !== documentId) return
    try {
      setActiveAction({
        publisherId: publisher._id,
        action: 'approve',
      })
      setFeedback(null)

      await approvePublisher(publisher._id, documentId)

      setPublishers((currentPublishers) =>
        currentPublishers.filter(
          (item) => item._id !== publisher._id,
        ),
      )
      refreshDirectory()

      setFeedback({
        type: 'success',
        message: `${publisher.userId.name} has been approved successfully.`,
      })
    } catch (error) {
      console.error('Failed to approve publisher:', error)

      setFeedback({
        type: 'error',
        message: getErrorMessage(
          error,
          'Unable to approve this publisher. Please try again.',
        ),
      })
    } finally {
      setActiveAction(null)
    }
  }

  // Open the rejection dialog for the selected publisher.
  const openRejectDialog = (publisher: PendingPublisher) => {
    setPublisherToReject(publisher)
    setRejectionReason('')
    setFeedback(null)
  }

  const closeRejectDialog = () => {
    if (activeAction) return

    setPublisherToReject(null)
    setRejectionReason('')
  }

  // Reject a publisher after validating the reason.
  const handleReject = async () => {
    if (!publisherToReject || activeAction) return

    const reason = rejectionReason.trim()

    if (!reason) {
      setFeedback({
        type: 'error',
        message: 'Please enter a reason for rejecting this application.',
      })
      return
    }

    const publisher = publisherToReject

    try {
      setActiveAction({
        publisherId: publisher._id,
        action: 'reject',
      })
      setFeedback(null)

      await rejectPublisher(publisher._id, {
        reason,
        documentId: publisher.registrationDocument?.id ?? null,
      })

      setPublishers((currentPublishers) =>
        currentPublishers.filter(
          (item) => item._id !== publisher._id,
        ),
      )
      refreshDirectory()

      setPublisherToReject(null)
      setRejectionReason('')

      setFeedback({
        type: 'success',
        message: `${publisher.userId.name}'s application has been rejected.`,
      })
    } catch (error) {
      console.error('Failed to reject publisher:', error)

      setFeedback({
        type: 'error',
        message: getErrorMessage(
          error,
          'Unable to reject this publisher. Please try again.',
        ),
      })
    } finally {
      setActiveAction(null)
    }
  }

  const handleViewDocument = (
    publisherId: string,
    registrationDocument: PublisherRegistrationDocument,
    returnFocusTo: HTMLButtonElement,
  ) => {
    if (activeAction) return
    setFeedback(null)
    setDocumentPreview({
      publisherId,
      registrationDocument,
      returnFocusTo,
      loadDocument: (signal) => getPublisherRegistrationDocument(publisherId, signal),
    })
  }

  const closeAccountDialog = () => {
    accountDialog.current?.close()
    setAccountPublisher(null)
  }

  const handleAccountStatus = async () => {
    if (activeAction || !accountPublisher) return
    const publisher = accountPublisher
    const isActive = !publisher.user.isActive
    setActiveAction({ publisherId: publisher.id, action: 'account' })
    setAccountError(null)
    setFeedback(null)

    try {
      const status = await setPublisherAccountStatus(publisher.id, isActive)
      refreshDirectory()
      setFeedback({
        type: 'success',
        message: `${publisher.user.name}'s account is now ${status.isActive ? 'active' : 'blocked'}.`,
      })
      closeAccountDialog()
    } catch (error) {
      setAccountError(getErrorMessage(error, 'Unable to update the account. Please try again.'))
    } finally {
      setActiveAction(null)
    }
  }

  const isProcessing = activeAction !== null
  const allPublishers = directory?.publishers ?? []
  const publisherPagination = directory?.pagination
  const hasDirectoryFilters = Boolean(
    directoryQuery.search || directoryQuery.verificationStatus ||
    directoryQuery.accountStatus || directoryQuery.publisherType,
  )
  const isUpdatingAccount = activeAction?.action === 'account'
  const accountAction = accountPublisher?.user.isActive ? 'Block' : 'Unblock'

  return (
    <main className="min-h-screen bg-background text-primary">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Page heading and pending count */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-accent">
              Publisher management
            </p>

            <h1 className="mt-2 font-serif text-3xl sm:text-4xl">
              Publisher verification
            </h1>

            <p className="mt-2 text-secondary">
              Review applications awaiting approval.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3">
            <Building2 size={20} className="text-accent" />

            <div>
              <p className="text-2xl font-semibold">
                {publishers.length}
              </p>
              <p className="text-xs text-secondary">
                Pending applications
              </p>
            </div>
          </div>
        </div>

        {/* Refresh and feedback */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-secondary">
            Review each application before making a decision.
          </p>

          <button
            type="button"
            onClick={() => {
              void fetchPublishers()
              refreshDirectory()
            }}
            disabled={isLoading || isAllPublishersLoading || isProcessing}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium hover:bg-background disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={
                isLoading || isAllPublishersLoading ? 'animate-spin' : ''
              }
            />
            Refresh
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mt-4 rounded-xl border p-4 ${
              feedback.type === 'success'
                ? 'border-success/20 bg-success/10 text-success'
                : 'border-error/20 bg-error/10 text-error'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <p>{feedback.message}</p>

              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setFeedback(null)}
                className="shrink-0"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        )}

        {/* Loading, error, empty, and list states */}
        {isLoading ? (
          <div
            role="status"
            className="mt-8 flex items-center justify-center gap-3 rounded-2xl border border-border bg-surface px-6 py-16 text-secondary"
          >
            <RefreshCw size={20} className="animate-spin" />
            Loading pending applications...
          </div>
        ) : error ? (
          <div
            role="alert"
            className="mt-8 rounded-2xl border border-error/20 bg-error/10 p-6"
          >
            <p className="font-medium text-error">{error}</p>

            <button
              type="button"
              onClick={() => void fetchPublishers()}
              className="mt-4 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium"
            >
              Try again
            </button>
          </div>
        ) : publishers.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-border bg-surface px-6 py-16 text-center">
            <Building2 size={36} className="mx-auto text-muted" />

            <h2 className="mt-4 text-lg font-semibold">
              No pending applications
            </h2>

            <p className="mt-2 text-secondary">
              All publisher applications have been reviewed.
            </p>
          </div>
        ) : (
          <section
            aria-label="Pending publisher applications"
            className="mt-8 grid gap-5 lg:grid-cols-2"
          >
            {publishers.map((publisher) => {
              const document = publisher.registrationDocument
              const documentReviewed = Boolean(document && reviewedDocuments[publisher._id] === document.id)
              const isApproving =
                activeAction?.publisherId === publisher._id &&
                activeAction.action === 'approve'

              const isRejecting =
                activeAction?.publisherId === publisher._id &&
                activeAction.action === 'reject'

              return (
                <article
                  key={publisher._id}
                  className="rounded-2xl border border-border bg-surface p-6"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <h2 className="text-lg font-semibold">
                        <Link
                          to={`/admin/publishers/${encodeURIComponent(publisher._id)}`}
                          className={publisherNameLinkClass}
                        >
                          {publisher.userId.name}
                        </Link>
                      </h2>

                      <p className="mt-1 flex items-center gap-2 break-all text-sm text-secondary">
                        <Mail size={16} className="shrink-0" />
                        {publisher.userId.email}
                      </p>
                    </div>

                    <span className="inline-flex self-start rounded-full bg-amber-500/10 px-3 py-1 text-sm font-medium text-amber-700 dark:text-amber-300">
                      Pending
                    </span>
                  </div>

                  <div className="mt-5 space-y-3 border-t border-border pt-4">
                    <div className="flex items-start gap-2 text-sm">
                      <Building2
                        size={17}
                        className="mt-0.5 shrink-0 text-muted"
                      />

                      <div>
                        <p className="text-secondary">Publisher type</p>
                        <p className="mt-1 capitalize">
                          {publisher.publisherType}
                        </p>
                      </div>
                    </div>

                    {publisher.publisherType === 'organization' &&
                      publisher.organizationName && (
                        <div className="text-sm">
                          <p className="text-secondary">
                            Organization name
                          </p>
                          <p className="mt-1">
                            {publisher.organizationName}
                          </p>
                        </div>
                      )}

                    <div className="flex items-center gap-2 text-sm">
                      <Mail size={17} className="text-muted" />

                      <span className="text-secondary">
                        Email verification:
                      </span>

                      <span
                        className={
                          publisher.userId.emailVerified
                            ? 'font-medium text-success'
                            : 'font-medium text-error'
                        }
                      >
                        {publisher.userId.emailVerified
                          ? 'Verified'
                          : 'Not verified'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-sm">
                      <CalendarDays size={17} className="text-muted" />

                      <span className="text-secondary">Submitted:</span>
                      <span>{formatDate(document?.uploadedAt ?? publisher.createdAt)}</span>
                    </div>
                  </div>

                  <div className="mt-5 space-y-2 text-sm">
                    <p className="font-medium">Registration document</p>
                    {document ? (
                      <>
                        <p className="break-all text-secondary">{document.originalFilename}</p>
                        <button
                          type="button"
                          disabled={isProcessing}
                          aria-haspopup="dialog"
                          onClick={(event) => handleViewDocument(publisher._id, document, event.currentTarget)}
                          className={documentButtonClass}
                        >
                          <Eye size={16} aria-hidden="true" />
                          View document
                        </button>
                        <label className="flex items-start gap-2 rounded-lg border border-border bg-background px-3 py-2.5 text-secondary has-checked:text-primary">
                          <input
                            type="checkbox"
                            checked={documentReviewed}
                            disabled={isProcessing || openedDocuments[publisher._id] !== document.id}
                            className="mt-0.5 size-4 shrink-0 accent-accent focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
                            onChange={(event) => {
                              const reviewed = event.target.checked ? document.id : ''
                              setReviewedDocuments((previous) => ({ ...previous, [publisher._id]: reviewed }))
                            }}
                          />
                          I reviewed the registration document and verified the publisher's details.
                        </label>
                      </>
                    ) : (
                      <p className="text-secondary">No document submitted. The publisher can upload one from their profile.</p>
                    )}
                  </div>

                  {/* Publisher review actions */}
                  <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => void handleApprove(publisher)}
                      disabled={isProcessing || !documentReviewed}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-success px-4 py-2.5 text-sm font-semibold text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <CheckCircle size={17} />
                      {isApproving ? 'Approving...' : 'Approve'}
                    </button>

                    <button
                      type="button"
                      onClick={() => openRejectDialog(publisher)}
                      disabled={isProcessing}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-error/30 px-4 py-2.5 text-sm font-semibold text-error hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <XCircle size={17} />
                      {isRejecting ? 'Rejecting...' : 'Reject'}
                    </button>
                  </div>
                </article>
              )
            })}
          </section>
        )}

        {/* All publishers management table */}
        <section className="mt-12">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-medium text-accent">
                Publisher directory
              </p>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl">
                All publishers
              </h2>
              <p className="mt-2 text-sm text-secondary">
                View every publisher and their current account and verification status.
              </p>
            </div>

            {publisherPagination && !isAllPublishersLoading && !allPublishersError && (
              <span aria-live="polite" className="self-start rounded-full border border-border bg-surface px-3 py-1.5 text-sm text-secondary sm:self-auto">
                {publisherPagination.total} {publisherPagination.total === 1 ? 'publisher' : 'publishers'}
              </span>
            )}
          </div>

          <div className="mb-4 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <form className="flex flex-wrap items-end gap-2" role="search" aria-label="Publisher directory" onSubmit={handleDirectorySearch}>
              <div className="min-w-0 flex-1">
                <label htmlFor="publisher-directory-search" className="mb-1.5 block text-sm font-medium">
                  Search publishers
                </label>
                <div className="relative">
                  <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden="true" />
                  <input
                    ref={directorySearch}
                    id="publisher-directory-search"
                    type="search"
                    value={searchInput}
                    maxLength={100}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="Name, email, or organization"
                    className={`${directoryInputClass} pl-9`}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-background transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
              >
                Search
              </button>
            </form>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm font-medium">
                Verification status
                <select
                  value={directoryQuery.verificationStatus ?? ''}
                  onChange={(event) => {
                    const verificationStatus = (event.target.value || undefined) as PublisherVerificationStatus | undefined
                    setDirectoryQuery((current) => ({ ...current, page: 1, verificationStatus }))
                  }}
                  className={`mt-1.5 ${directoryInputClass}`}
                >
                  <option value="">All verification statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </label>
              <label className="block text-sm font-medium">
                Account status
                <select
                  value={directoryQuery.accountStatus ?? ''}
                  onChange={(event) => {
                    const accountStatus = (event.target.value || undefined) as PublisherAccountStatus | undefined
                    setDirectoryQuery((current) => ({ ...current, page: 1, accountStatus }))
                  }}
                  className={`mt-1.5 ${directoryInputClass}`}
                >
                  <option value="">All accounts</option>
                  <option value="active">Active</option>
                  <option value="blocked">Blocked</option>
                </select>
              </label>
              <label className="block text-sm font-medium">
                Publisher type
                <select
                  value={directoryQuery.publisherType ?? ''}
                  onChange={(event) => {
                    const publisherType = (event.target.value || undefined) as PublisherType | undefined
                    setDirectoryQuery((current) => ({ ...current, page: 1, publisherType }))
                  }}
                  className={`mt-1.5 ${directoryInputClass}`}
                >
                  <option value="">All publisher types</option>
                  <option value="individual">Individual</option>
                  <option value="organization">Organization</option>
                </select>
              </label>
            </div>

            {(hasDirectoryFilters || searchInput) && (
              <button
                type="button"
                onClick={clearDirectoryFilters}
                className="rounded text-sm font-medium text-accent hover:underline focus-visible:ring-2 focus-visible:ring-accent"
              >
                Clear filters
              </button>
            )}
          </div>

          {isAllPublishersLoading ? (
            <div
              role="status"
              className="flex items-center justify-center gap-3 rounded-2xl border border-border bg-surface px-6 py-12 text-secondary"
            >
              <RefreshCw size={20} className="animate-spin" />
              Loading publishers...
            </div>
          ) : allPublishersError ? (
            <div
              role="alert"
              className="rounded-2xl border border-error/20 bg-error/10 p-6"
            >
              <p className="font-medium text-error">{allPublishersError}</p>
              <button
                type="button"
                onClick={refreshDirectory}
                className="mt-4 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium"
              >
                Try again
              </button>
            </div>
          ) : allPublishers.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface px-6 py-12 text-center">
              <Building2 size={32} className="mx-auto text-muted" />
              <h3 className="mt-3 font-semibold">
                {hasDirectoryFilters ? 'No matching publishers' : 'No publishers found'}
              </h3>
              <p className="mt-1 text-sm text-secondary">
                {hasDirectoryFilters ? 'Try another search or clear the filters.' : 'Publisher accounts will appear here.'}
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left text-sm">
                  <thead className="border-b border-border bg-background/70 text-xs uppercase tracking-wide text-secondary">
                    <tr>
                      <th className="px-5 py-4 font-medium">Publisher</th>
                      <th className="px-5 py-4 font-medium">Type</th>
                      <th className="px-5 py-4 font-medium">Organization</th>
                      <th className="px-5 py-4 font-medium">Verification</th>
                      <th className="px-5 py-4 font-medium">Document</th>
                      <th className="px-5 py-4 font-medium">Email</th>
                      <th className="px-5 py-4 font-medium">Account</th>
                      <th className="px-5 py-4 font-medium">Joined</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-border">
                    {allPublishers.map((publisher) => {
                      const document = publisher.registrationDocument
                      const verificationStatus =
                        publisher.verification.status

                      const verificationBadge =
                        verificationStatus === 'approved'
                          ? 'bg-success/10 text-success'
                          : verificationStatus === 'rejected'
                            ? 'bg-error/10 text-error'
                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'

                      return (
                        <tr
                          key={publisher.id}
                          className="transition-colors hover:bg-background/60"
                        >
                          <td className="px-5 py-4">
                            <Link
                              to={`/admin/publishers/${encodeURIComponent(publisher.id)}`}
                              className={`${publisherNameLinkClass} font-medium text-primary`}
                            >
                              {publisher.user.name}
                            </Link>
                            <p className="mt-1 text-xs text-secondary">
                              {publisher.user.email}
                            </p>
                          </td>

                          <td className="px-5 py-4 capitalize">
                            {publisher.publisherType}
                          </td>

                          <td className="px-5 py-4 text-secondary">
                            {publisher.organizationName ?? '—'}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${verificationBadge}`}
                            >
                              {verificationStatus}
                            </span>
                            {publisher.verification.reason && (
                              <p
                                className="mt-1 max-w-[180px] truncate text-xs text-secondary"
                                title={publisher.verification.reason}
                              >
                                {publisher.verification.reason}
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            {document ? (
                              <button
                                type="button"
                                disabled={isProcessing}
                                title={document.originalFilename}
                                aria-haspopup="dialog"
                                onClick={(event) => handleViewDocument(publisher.id, document, event.currentTarget)}
                                className={documentButtonClass}
                              >
                                <Eye size={16} aria-hidden="true" />
                                View document
                              </button>
                            ) : (
                              <span className="text-secondary">Missing</span>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={
                                publisher.user.emailVerified
                                  ? 'font-medium text-success'
                                  : 'font-medium text-error'
                              }
                            >
                              {publisher.user.emailVerified
                                ? 'Verified'
                                : 'Not verified'}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={
                                publisher.user.isActive
                                  ? 'font-medium text-success'
                                  : 'font-medium text-error'
                              }
                            >
                              {publisher.user.isActive ? 'Active' : 'Blocked'}
                            </span>
                            <button
                              id={`publisher-account-action-${publisher.id}`}
                              type="button"
                              disabled={isProcessing}
                              onClick={(event) => {
                                accountTrigger.current = event.currentTarget
                                setAccountError(null)
                                setAccountPublisher(publisher)
                              }}
                              className="mt-2 block rounded-lg border border-border px-3 py-1 text-xs font-medium hover:bg-background focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
                            >
                              {activeAction?.publisherId === publisher.id && activeAction.action === 'account'
                                ? 'Updating…'
                                : publisher.user.isActive ? 'Block' : 'Unblock'}
                            </button>
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 text-secondary">
                            {formatDate(publisher.createdAt)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!isAllPublishersLoading && !allPublishersError && publisherPagination && publisherPagination.totalPages > 1 && (
            <nav aria-label="Publisher directory pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-secondary">
                Page {publisherPagination.page} of {publisherPagination.totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={pageButtonClass}
                  disabled={isProcessing || publisherPagination.page <= 1}
                  onClick={() => setDirectoryQuery((current) => ({ ...current, page: current.page - 1 }))}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  Previous
                </button>
                <button
                  type="button"
                  className={pageButtonClass}
                  disabled={isProcessing || publisherPagination.page >= publisherPagination.totalPages}
                  onClick={() => setDirectoryQuery((current) => ({ ...current, page: current.page + 1 }))}
                >
                  Next
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
        </section>
      </div>

      {documentPreview && (
        <RegistrationDocumentPreview
          registrationDocument={documentPreview.registrationDocument}
          loadDocument={documentPreview.loadDocument}
          returnFocusTo={documentPreview.returnFocusTo}
          onClose={() => setDocumentPreview(null)}
          onPreviewOpened={(documentId) => setOpenedDocuments((previous) => ({
            ...previous,
            [documentPreview.publisherId]: documentId,
          }))}
        />
      )}

      {accountPublisher && (
        <dialog
          ref={accountDialog}
          aria-labelledby="publisher-account-dialog-title"
          aria-describedby="publisher-account-dialog-description"
          className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg rounded-2xl border border-border bg-surface p-6 text-primary shadow-xl backdrop:bg-black/50"
          onCancel={(event) => {
            event.preventDefault()
            if (!isUpdatingAccount) closeAccountDialog()
          }}
        >
          <h2 id="publisher-account-dialog-title" className="text-xl font-semibold">
            {accountAction} publisher account
          </h2>
          <p id="publisher-account-dialog-description" className="mt-2 wrap-anywhere text-sm text-secondary">
            {accountAction === 'Block'
              ? `${accountPublisher.user.name} will lose access to their publisher account. Their published books will stay available.`
              : `${accountPublisher.user.name} will regain access to their publisher account.`}
          </p>
          {accountError && (
            <p role="alert" className="mt-4 rounded-lg border border-error/20 bg-error/10 px-3 py-2 text-sm text-error">
              {accountError}
            </p>
          )}
          <form
            className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"
            onSubmit={(event) => {
              event.preventDefault()
              void handleAccountStatus()
            }}
          >
            <button
              type="button"
              onClick={closeAccountDialog}
              disabled={isUpdatingAccount}
              className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-background focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdatingAccount}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 ${
                accountAction === 'Block' ? 'bg-error text-background' : 'bg-primary text-background'
              }`}
            >
              {isUpdatingAccount && <RefreshCw size={16} className="animate-spin" aria-hidden="true" />}
              {isUpdatingAccount ? 'Updating…' : accountAction}
            </button>
          </form>
        </dialog>
      )}

      {/* Rejection reason dialog */}
      {publisherToReject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeRejectDialog()
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-dialog-title"
            className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="reject-dialog-title"
                  className="text-xl font-semibold"
                >
                  Reject publisher application
                </h2>

                <p className="mt-2 text-sm text-secondary">
                  You are rejecting {publisherToReject.userId.name}'s
                  application. Provide a reason for this decision.
                </p>
              </div>

              <button
                type="button"
                onClick={closeRejectDialog}
                disabled={isProcessing}
                aria-label="Close rejection dialog"
                className="rounded-lg p-1 hover:bg-background disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <form
              className="mt-5"
              onSubmit={(event) => {
                event.preventDefault()
                void handleReject()
              }}
            >
              <label
                htmlFor="rejection-reason"
                className="mb-2 block text-sm font-medium"
              >
                Rejection reason <span className="text-error">*</span>
              </label>

              <textarea
                id="rejection-reason"
                value={rejectionReason}
                onChange={(event) =>
                  setRejectionReason(event.target.value)
                }
                required
                maxLength={1000}
                rows={4}
                disabled={isProcessing}
                placeholder="Explain why this application is being rejected..."
                className="w-full resize-y rounded-xl border border-border bg-background px-3 py-3 text-sm outline-none focus:border-accent disabled:opacity-50"
              />

              <p className="mt-1 text-right text-xs text-secondary">
                {rejectionReason.length}/1000 characters
              </p>

              <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeRejectDialog}
                  disabled={isProcessing}
                  className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-background disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isProcessing || !rejectionReason.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-error px-4 py-2.5 text-sm font-semibold text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isRejectingDialogLoading(activeAction) ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Rejecting...
                    </>
                  ) : (
                    'Confirm rejection'
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}

function isRejectingDialogLoading(action: PublisherAction | null) {
  return action?.action === 'reject'
}

export default AdminPublishersPage

