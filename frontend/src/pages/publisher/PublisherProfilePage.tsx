import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import axios from 'axios'
import { Eye, Pencil, RefreshCw, Trash2, Upload } from 'lucide-react'
import RegistrationDocumentInput from '../../components/publisher/RegistrationDocumentInput'
import RegistrationDocumentPreview from '../../components/publisher/RegistrationDocumentPreview'
import { validatePublisherDocument } from '../../schemas/publisherDocumentSchema'
import {
  getMyProfile,
  getMyRegistrationDocument,
  removeProfilePhoto,
  resubmitPublisherApplication,
  updateProfilePhoto,
} from '../../services/publisher/publisherService'
import type { PublisherProfile, PublisherProfileDetails } from '../../types/publisherProfile'

const pageClass = 'mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8'
const cardClass = 'rounded-2xl border border-border bg-surface p-5 sm:p-6'
const primaryButtonClass = 'inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-background transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50'
const photoMenuButtonClass = 'flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium transition hover:bg-background focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent'
const maxPhotoSize = 5 * 1024 * 1024
const statusStyles = {
  pending: 'bg-accent-soft text-primary',
  approved: 'bg-success/10 text-success',
  rejected: 'bg-error/10 text-error',
}

export default function PublisherProfilePage() {
  const [profile, setProfile] = useState<PublisherProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [documentPreviewTrigger, setDocumentPreviewTrigger] = useState<HTMLButtonElement | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const photoInputId = useId()
  const photoInput = useRef<HTMLInputElement>(null)
  const photoEditButton = useRef<HTMLButtonElement>(null)
  const photoControls = useRef<HTMLDivElement>(null)
  const [photoOptionsOpen, setPhotoOptionsOpen] = useState(false)
  const [photoAction, setPhotoAction] = useState<'upload' | 'remove' | null>(null)
  const [photoError, setPhotoError] = useState('')
  const [photoNotice, setPhotoNotice] = useState('')
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string>()

  useEffect(() => {
    async function fetchProfile() {
      try {
        setLoading(true)
        setError(null)

        const data = await getMyProfile()
        setProfile(data)
      } catch (error) {
        setError(axios.isAxiosError(error)
          ? error.response?.data?.message ?? 'Unable to load your profile. Please try again.'
          : 'Unable to load your profile. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [refreshKey])

  useEffect(() => {
    if (!photoOptionsOpen) return

    function dismissPhotoOptions(event: PointerEvent) {
      if (event.target instanceof Node && !photoControls.current?.contains(event.target)) {
        setPhotoOptionsOpen(false)
      }
    }

    document.addEventListener('pointerdown', dismissPhotoOptions)
    return () => document.removeEventListener('pointerdown', dismissPhotoOptions)
  }, [photoOptionsOpen])

  function closePhotoOptions() {
    setPhotoOptionsOpen(false)
    photoEditButton.current?.focus()
  }

  async function savePhoto(file?: File) {
    if (photoAction) return
    setPhotoError('')
    setPhotoNotice('')
    setPhotoAction(file ? 'upload' : 'remove')
    try {
      const updated = file
        ? await updateProfilePhoto(file)
        : await removeProfilePhoto()
      setProfile((current) => current ? { ...current, user: updated.user } : current)
      setFailedPhotoUrl(undefined)
      setPhotoNotice(file ? 'Profile photo updated.' : 'Profile photo removed.')
    } catch (error) {
      const fallback = file ? 'Unable to update your profile photo.' : 'Unable to remove your profile photo.'
      setPhotoError(axios.isAxiosError(error) ? error.response?.data?.message ?? fallback : fallback)
    } finally {
      setPhotoAction(null)
    }
  }

  function handlePhotoSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file || photoAction) return

    setPhotoNotice('')
    const genericType = !file.type || file.type === 'application/octet-stream'
    const isImage = genericType
      ? /\.(jpe?g|png)$/i.test(file.name)
      : file.type === 'image/jpeg' || file.type === 'image/png'

    if (!isImage || file.size === 0) {
      setPhotoError('Choose a JPEG or PNG profile photo.')
      return
    }
    if (file.size > maxPhotoSize) {
      setPhotoError('Profile photo must be 5 MB or smaller.')
      return
    }
    void savePhoto(file)
  }

  if (loading) {
    return (
      <div className={pageClass}>
        <div role="status" className={`${cardClass} flex items-center justify-center gap-3 text-secondary`}>
          <RefreshCw size={20} className="animate-spin text-accent" aria-hidden="true" />
          Loading your profile...
        </div>
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className={pageClass}>
        <div className={cardClass}>
          <p role="alert" className="text-error">{error ?? 'Profile not found.'}</p>
          <button
            type="button"
            onClick={() => setRefreshKey((current) => current + 1)}
            className={`mt-4 ${primaryButtonClass}`}
          >
            <RefreshCw size={16} aria-hidden="true" />
            Try again
          </button>
        </div>
      </div>
    )
  }

  const { user, publisher } = profile
  const registrationDocument = publisher.registrationDocument
  const photoUrl = user.profilepic?.url
  const status = publisher.verification.status
  const canEdit = status === 'rejected' || (status === 'pending' && !publisher.registrationDocument)

  return (
    <div className={`${pageClass} text-primary`}>
      <h1 className="mb-6 font-serif text-3xl sm:text-4xl">
        Publisher Profile
      </h1>

      {submitted && (
        <p role="status" className="mb-4 rounded-xl border border-success/20 bg-success/10 px-4 py-3 text-sm text-success">
          Your application was submitted for review.
        </p>
      )}

      <section className={cardClass}>
        <div className="flex items-center gap-4">
          <div
            ref={photoControls}
            className="relative shrink-0"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setPhotoOptionsOpen(false)
              }
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && photoOptionsOpen) {
                event.preventDefault()
                closePhotoOptions()
              }
            }}
          >
            {photoUrl && photoUrl !== failedPhotoUrl ? (
              <img
                src={photoUrl}
                alt={`${user.name}'s profile photo`}
                onError={() => setFailedPhotoUrl(photoUrl)}
                className="size-16 rounded-full object-cover sm:size-20"
              />
            ) : (
              <div aria-hidden="true" className="flex size-16 items-center justify-center rounded-full bg-accent-soft text-2xl font-semibold text-primary sm:size-20">
                {user.name.charAt(0).toUpperCase()}
              </div>
            )}
            <input
              ref={photoInput}
              type="file"
              accept="image/jpeg,image/png"
              className="hidden"
              disabled={photoAction !== null}
              onChange={handlePhotoSelection}
            />
            <button
              ref={photoEditButton}
              type="button"
              aria-label="Edit profile photo"
              aria-expanded={photoOptionsOpen}
              aria-controls={`${photoInputId}-options`}
              aria-disabled={photoAction !== null}
              title="Edit profile photo"
              className="absolute -right-2 -bottom-1 inline-flex size-9 items-center justify-center rounded-full border border-border bg-surface text-primary shadow-sm transition hover:bg-background focus-visible:ring-2 focus-visible:ring-accent aria-disabled:cursor-wait"
              onClick={() => {
                if (!photoAction) setPhotoOptionsOpen((open) => !open)
              }}
            >
              {photoAction
                ? <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
                : <Pencil size={16} aria-hidden="true" />}
            </button>
            <div
              id={`${photoInputId}-options`}
              hidden={!photoOptionsOpen}
              className="absolute top-full left-0 z-10 mt-2 w-48 rounded-lg border border-border bg-surface p-1.5 shadow-lg"
            >
              <button
                type="button"
                className={photoMenuButtonClass}
                aria-describedby={`${photoInputId}-help`}
                onClick={() => {
                  closePhotoOptions()
                  photoInput.current?.click()
                }}
              >
                <Upload size={16} aria-hidden="true" />
                {photoUrl ? 'Change photo' : 'Add photo'}
              </button>
              {photoUrl && (
                <button
                  type="button"
                  className={`${photoMenuButtonClass} text-error`}
                  onClick={() => {
                    closePhotoOptions()
                    void savePhoto()
                  }}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  Remove photo
                </button>
              )}
              <p id={`${photoInputId}-help`} className="px-3 py-1 text-xs text-secondary">
                JPEG or PNG up to 5 MB.
              </p>
            </div>
          </div>

          <div className="min-w-0 wrap-anywhere">
            <h2 className="text-xl font-semibold">
              {user.name}
            </h2>
            <p className="text-secondary">{user.email}</p>
          </div>
        </div>

        {photoError && <p role="alert" className="mt-3 text-sm text-error">{photoError}</p>}
        {(photoAction || photoNotice) && (
          <p role="status" className={`mt-3 text-sm ${photoAction ? 'text-secondary' : 'text-success'}`}>
            {photoAction === 'upload' ? 'Uploading photo…' : photoAction === 'remove' ? 'Removing photo…' : photoNotice}
          </p>
        )}

        <hr className="my-6 border-border" />

        <h3 className="mb-4 text-lg font-semibold">
          Publisher Details
        </h3>

        <div className="space-y-4">
          <div>
            <p className="text-sm text-secondary">Publisher Type</p>
            <p className="font-medium capitalize">
              {publisher.publisherType}
            </p>
          </div>

          {publisher.publisherType === 'organization' && (
            <div>
              <p className="text-sm text-secondary">Organization Name</p>
              <p className="wrap-anywhere font-medium">
                {publisher.organizationName || 'Not provided'}
              </p>
            </div>
          )}

          <div>
            <p className="text-sm text-secondary">Verification Status</p>
            <span
              className={`mt-1 inline-block rounded-full px-3 py-1 text-sm font-medium capitalize ${
                statusStyles[status]
              }`}
            >
              {status}
            </span>
          </div>

          <div>
            <p className="text-sm text-secondary">Registration Document</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <p className="min-w-0 wrap-anywhere">
                {registrationDocument?.originalFilename ?? 'No document submitted'}
              </p>
              {registrationDocument && (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={(event) => setDocumentPreviewTrigger(event.currentTarget)}
                  className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium transition hover:bg-background focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Eye size={16} aria-hidden="true" />
                  View document
                </button>
              )}
            </div>
          </div>

          {status === 'rejected' && publisher.verification.reason && (
            <div className="rounded-xl border border-error/20 bg-error/10 px-4 py-3">
              <p className="text-sm font-medium text-error">Rejection Reason</p>
              <p className="mt-1 wrap-anywhere text-sm text-primary">
                {publisher.verification.reason}
              </p>
            </div>
          )}

          {publisher.verification.reviewedAt && (
            <div>
              <p className="text-sm text-secondary">Last Reviewed</p>
              <p>
                {new Date(
                  publisher.verification.reviewedAt,
                ).toLocaleDateString()}
              </p>
            </div>
          )}
        </div>
      </section>
      {canEdit && (
        <PublisherReapplicationForm
          publisher={publisher}
          onSubmitted={(updatedProfile) => {
            setProfile((current) =>
              current ? { ...current, publisher: updatedProfile.publisher } : current,
            )
            setSubmitted(true)
          }}
        />
      )}
      {registrationDocument && documentPreviewTrigger && (
        <RegistrationDocumentPreview
          key={registrationDocument.id}
          registrationDocument={registrationDocument}
          loadDocument={getMyRegistrationDocument}
          returnFocusTo={documentPreviewTrigger}
          onClose={() => setDocumentPreviewTrigger(null)}
        />
      )}
    </div>
  )
}

function PublisherReapplicationForm({ publisher, onSubmitted }: {
  publisher: PublisherProfileDetails
  onSubmitted: (profile: PublisherProfile) => void
}) {
  const [publisherType, setPublisherType] = useState(publisher.publisherType)
  const [organizationName, setOrganizationName] = useState(publisher.organizationName ?? '')
  const [document, setDocument] = useState<File | null>(null)
  const [documentError, setDocumentError] = useState<string>()
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const rejected = publisher.verification.status === 'rejected'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(undefined)
    const fileError = document ? validatePublisherDocument(document) : 'Upload a registration document.'
    setDocumentError(fileError)
    if (!document || fileError || saving) return

    const organization = organizationName.trim()
    if (publisherType === 'organization' && organization.length < 2) {
      setError('Enter an organization name with at least 2 characters.')
      return
    }

    setSaving(true)
    try {
      const profile = await resubmitPublisherApplication({
        publisherType,
        ...(publisherType === 'organization' && { organizationName: organization }),
      }, document)
      onSubmitted(profile)
    } catch (error) {
      setError(
        axios.isAxiosError(error)
          ? error.response?.data?.message ?? 'Unable to submit your application. Please try again.'
          : 'Unable to submit your application. Please try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  const inputClass = 'mt-2 block w-full rounded-lg border border-border bg-background px-4 py-3 text-primary outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-50'
  return (
    <section className={`mt-6 ${cardClass}`}>
      <h2 className="font-serif text-2xl">
        {rejected ? 'Edit and reapply' : 'Complete your application'}
      </h2>
      <p className="mt-1 text-sm text-secondary">
        {rejected
          ? 'Update your publisher details and upload a fresh document to request another review.'
          : 'Add your registration document so an admin can review your application.'}
      </p>
      <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
        <label className="block text-sm font-medium">
          Publisher type
          <select
            className={inputClass}
            value={publisherType}
            disabled={saving}
            onChange={(event) => setPublisherType(event.target.value === 'organization' ? 'organization' : 'individual')}
          >
            <option value="individual">Individual</option>
            <option value="organization">Organization</option>
          </select>
        </label>
        {publisherType === 'organization' && (
          <label className="block text-sm font-medium">
            Organization name *
            <input
              className={inputClass}
              value={organizationName}
              onChange={(event) => setOrganizationName(event.target.value)}
              minLength={2}
              maxLength={100}
              required
              disabled={saving}
            />
          </label>
        )}
        <RegistrationDocumentInput
          file={document}
          error={documentError}
          disabled={saving}
          onChange={(file) => {
            setDocument(file)
            setDocumentError(file ? validatePublisherDocument(file) : undefined)
          }}
        />
        {error && (
          <p role="alert" className="rounded-lg border border-error/20 bg-error/10 px-4 py-3 text-sm text-error">
            {error}
          </p>
        )}
        <button
          className={`w-full sm:w-auto ${primaryButtonClass}`}
          type="submit"
          disabled={saving}
        >
          {saving && <RefreshCw size={16} className="animate-spin" aria-hidden="true" />}
          {saving ? 'Submitting…' : 'Submit for review'}
        </button>
      </form>
    </section>
  )
}
