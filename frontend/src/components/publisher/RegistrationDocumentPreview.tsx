import { useEffect, useId, useRef, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'
import type { PublisherRegistrationDocument } from '../../types/publisherVerification'

interface Props {
  registrationDocument: PublisherRegistrationDocument
  loadDocument: (signal: AbortSignal) => Promise<{ documentId: string | undefined; file: Blob }>
  onClose: () => void
  returnFocusTo: HTMLButtonElement
  onPreviewOpened?: (documentId: string) => void
}

type PreviewState =
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'error'; message: string }

const buttonClass = 'inline-flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-primary transition hover:bg-background focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50'

export default function RegistrationDocumentPreview({
  registrationDocument,
  loadDocument,
  onClose,
  returnFocusTo,
  onPreviewOpened,
}: Props) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [preview, setPreview] = useState<PreviewState>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const isPdf = registrationDocument.contentType === 'application/pdf'
  const canEmbedPdf = navigator.pdfViewerEnabled !== false

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()

    return () => {
      if (dialog?.open) dialog.close()
      if (returnFocusTo.isConnected) returnFocusTo.focus()
    }
  }, [returnFocusTo])

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | undefined

    async function fetchDocument() {
      try {
        const result = await loadDocument(controller.signal)
        if (controller.signal.aborted) return
        if (result.documentId !== registrationDocument.id) {
          setPreview({ status: 'error', message: 'The document changed. Refresh this page before opening it again.' })
          return
        }
        if (result.file.type !== registrationDocument.contentType || result.file.size === 0) {
          throw new Error('Invalid registration document response')
        }

        objectUrl = URL.createObjectURL(result.file)
        setPreview({ status: 'ready', url: objectUrl })
      } catch {
        if (controller.signal.aborted) return
        setPreview({
          status: 'error',
          message: 'Unable to load the registration document.',
        })
      }
    }

    void fetchDocument()
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [loadDocument, registrationDocument.contentType, registrationDocument.id, reloadKey])

  function markPreviewOpened() {
    onPreviewOpened?.(registrationDocument.id)
  }

  function reloadPreview() {
    setPreview({ status: 'loading' })
    setReloadKey((current) => current + 1)
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-5xl rounded-2xl border border-border bg-surface text-primary shadow-xl backdrop:bg-black/50"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className="flex items-start justify-between gap-4 border-b border-border p-4 sm:px-6">
        <div className="min-w-0">
          <h2 id={titleId} className="text-lg font-semibold">Registration document</h2>
          <p className="mt-1 wrap-anywhere text-sm text-secondary">
            {registrationDocument.originalFilename}
          </p>
        </div>
        <button type="button" aria-label="Close document preview" onClick={onClose} className={buttonClass}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="p-4 sm:p-6">
        {preview.status === 'loading' && (
          <p role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-secondary">
            <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
            Loading document…
          </p>
        )}
        {preview.status === 'error' && (
          <p role="alert" className="rounded-lg border border-error/20 bg-error/10 px-4 py-3 text-sm text-error">
            {preview.message}
          </p>
        )}
        {preview.status === 'ready' && (
          isPdf ? (
            canEmbedPdf ? (
              <iframe
                src={preview.url}
                title={registrationDocument.originalFilename}
                referrerPolicy="no-referrer"
                onLoad={markPreviewOpened}
                className="h-[60dvh] min-h-48 w-full rounded-lg border border-border bg-background"
              />
            ) : (
              <p className="rounded-lg border border-border bg-background px-4 py-3 text-sm text-secondary">
                This browser does not support PDF previews. Download the file to review it.
              </p>
            )
          ) : (
            <img
              src={preview.url}
              alt={registrationDocument.originalFilename}
              referrerPolicy="no-referrer"
              onLoad={markPreviewOpened}
              onError={() => setPreview({ status: 'error', message: 'Unable to display this image. Try loading the preview again.' })}
              className="mx-auto max-h-[60dvh] max-w-full rounded-lg object-contain"
            />
          )
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className={buttonClass}
            disabled={preview.status === 'loading'}
            onClick={reloadPreview}
          >
            <RefreshCw size={16} aria-hidden="true" />
            {preview.status === 'error' ? 'Try again' : 'Reload preview'}
          </button>
          {preview.status === 'ready' && isPdf && !canEmbedPdf && (
            <a href={preview.url} download={registrationDocument.originalFilename} onClick={markPreviewOpened} className={buttonClass}>
              Download PDF
            </a>
          )}
        </div>
      </div>
    </dialog>
  )
}
