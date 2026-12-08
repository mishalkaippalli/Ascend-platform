import { useEffect, useState } from 'react'
import { isAxiosError } from 'axios'
import { Link, useParams } from 'react-router-dom'
import RegistrationDocumentPreview from '../../components/publisher/RegistrationDocumentPreview'
import {
  getAdminPublisherDetails,
  getPublisherRegistrationDocument,
} from '../../services/admin/publisherService'
import type { PublisherAdminListItem } from '../../types/publisher'
import type { PublisherVerificationStatus } from '../../types/publisherVerification'

const panelClass = 'space-y-4 rounded-2xl border border-border bg-surface p-5'
const buttonClass = 'rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-background focus-visible:ring-2 focus-visible:ring-accent'
const dateFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })
const verificationLabels: Record<PublisherVerificationStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
}

type PublisherDetailsLoad = { publisherId: string } & (
  | { publisher: PublisherAdminListItem }
  | { error: string; retryable: boolean }
)

interface DocumentPreview {
  publisherId: string
  returnFocusTo: HTMLButtonElement
  loadDocument: (signal: AbortSignal) => ReturnType<typeof getPublisherRegistrationDocument>
}

export default function AdminPublisherDetailsPage() {
  const { publisherId } = useParams<{ publisherId: string }>()
  const [load, setLoad] = useState<PublisherDetailsLoad | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  const [preview, setPreview] = useState<DocumentPreview | null>(null)

  useEffect(() => {
    if (!publisherId) return

    const controller = new AbortController()

    async function loadPublisherDetails(id: string, signal: AbortSignal) {
      try {
        const publisher = await getAdminPublisherDetails(id, signal)
        if (!signal.aborted) setLoad({ publisherId: id, publisher })
      } catch (error) {
        if (signal.aborted) return

        const status = isAxiosError(error) ? error.response?.status : undefined
        const notFound = status === 404 || status === 400
        setLoad({
          publisherId: id,
          error: notFound ? 'Publisher not found.' : 'Unable to load publisher details.',
          retryable: !notFound,
        })
      }
    }

    void loadPublisherDetails(publisherId, controller.signal)
    return () => controller.abort()
  }, [publisherId, retryKey])

  const current = load?.publisherId === publisherId ? load : null
  const publisher = current && 'publisher' in current ? current.publisher : null
  const failure = current && 'error' in current ? current : null
  const registrationDocument = publisher?.registrationDocument

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 px-4 py-10 text-primary sm:px-6 lg:px-8">
      <Link
        to="/admin/publishers"
        className="rounded text-sm font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-accent"
      >
        Back to Publishers
      </Link>

      <h1 className="break-words font-serif text-3xl sm:text-4xl">{publisher?.user.name ?? 'Publisher details'}</h1>

      {publisherId && !current && <p role="status" className="text-secondary">Loading publisher details...</p>}
      {(!publisherId || failure) && (
        <div className={panelClass}>
          <p role="alert" className="text-error">{failure?.error ?? 'Publisher not found.'}</p>
          {failure?.retryable && (
            <button
              type="button"
              className={buttonClass}
              onClick={() => {
                setLoad(null)
                setRetryKey((key) => key + 1)
              }}
            >
              Try again
            </button>
          )}
        </div>
      )}

      {publisher && (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <section className={panelClass} aria-labelledby="publisher-account-information">
            <h2 id="publisher-account-information" className="text-lg font-semibold">Account information</h2>
            <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-secondary">Email</dt>
                <dd className="mt-1 break-all">{publisher.user.email}</dd>
              </div>
              <div>
                <dt className="text-secondary">Publisher type</dt>
                <dd className="mt-1">{publisher.publisherType === 'organization' ? 'Organization' : 'Individual'}</dd>
              </div>
              {publisher.organizationName && (
                <div>
                  <dt className="text-secondary">Organization</dt>
                  <dd className="mt-1 break-words">{publisher.organizationName}</dd>
                </div>
              )}
              <div>
                <dt className="text-secondary">Email verification</dt>
                <dd className="mt-1">{publisher.user.emailVerified ? 'Verified' : 'Unverified'}</dd>
              </div>
              <div>
                <dt className="text-secondary">Account status</dt>
                <dd className="mt-1">
                  <span className={`inline-block rounded-full px-3 py-1 font-medium ${publisher.user.isActive ? 'bg-success/10 text-success' : 'bg-error/10 text-error'}`}>
                    {publisher.user.isActive ? 'Active' : 'Blocked'}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-secondary">Joined</dt>
                <dd className="mt-1">
                  <time dateTime={publisher.user.createdAt}>{dateFormatter.format(new Date(publisher.user.createdAt))}</time>
                </dd>
              </div>
            </dl>
          </section>

          <section className={panelClass} aria-labelledby="publisher-verification-information">
            <h2 id="publisher-verification-information" className="text-lg font-semibold">Publisher verification</h2>
            <p className="inline-block rounded-full bg-accent-soft px-3 py-1 text-sm font-medium text-primary">
              {verificationLabels[publisher.verification.status]}
            </p>
            <dl className="space-y-3 text-sm">
              {publisher.verification.reviewedAt && (
                <div>
                  <dt className="text-secondary">Reviewed on</dt>
                  <dd className="mt-1">
                    <time dateTime={publisher.verification.reviewedAt}>{dateFormatter.format(new Date(publisher.verification.reviewedAt))}</time>
                  </dd>
                </div>
              )}
              {publisher.verification.reason && (
                <div>
                  <dt className="text-secondary">Review feedback</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words">{publisher.verification.reason}</dd>
                </div>
              )}
              <div>
                <dt className="text-secondary">Registration document</dt>
                <dd className="mt-1 break-words">
                  {registrationDocument?.originalFilename ?? 'No registration document submitted.'}
                </dd>
              </div>
            </dl>
            {registrationDocument && (
              <button
                type="button"
                className={buttonClass}
                onClick={(event) => {
                  setPreview({
                    publisherId: publisher.id,
                    returnFocusTo: event.currentTarget,
                    loadDocument: (signal) => getPublisherRegistrationDocument(publisher.id, signal),
                  })
                }}
              >
                View document
              </button>
            )}
          </section>
        </div>
      )}

      {registrationDocument && preview && preview.publisherId === publisher?.id && (
        <RegistrationDocumentPreview
          registrationDocument={registrationDocument}
          loadDocument={preview.loadDocument}
          returnFocusTo={preview.returnFocusTo}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  )
}
