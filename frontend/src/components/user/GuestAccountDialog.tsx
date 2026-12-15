import { useId, type RefObject } from 'react'
import { Link } from 'react-router-dom'

interface GuestAccountDialogProps {
  dialogRef: RefObject<HTMLDialogElement | null>
  action: 'wishlist' | 'cart'
  loginState?: { fromCatalog?: boolean; catalogSearch?: string }
}

export function GuestAccountDialog({
  dialogRef,
  action,
  loginState,
}: GuestAccountDialogProps) {
  const titleId = useId()
  const messageId = useId()

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={messageId}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-border bg-surface p-6 text-primary shadow-xl backdrop:bg-black/50"
    >
      <h2 id={titleId} className="font-serif text-2xl">
        Sign in or create an account
      </h2>
      <p id={messageId} className="mt-2 text-sm leading-relaxed text-secondary">
        You need an Ascend account to use your {action}.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          to="/login"
          state={{ ...loginState, action }}
          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-background transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Sign in
        </Link>
        <Link
          to="/signup"
          className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium transition hover:bg-background focus-visible:ring-2 focus-visible:ring-accent"
        >
          Create account
        </Link>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="rounded-lg px-4 py-2.5 text-sm font-medium text-secondary transition hover:bg-background hover:text-primary focus-visible:ring-2 focus-visible:ring-accent"
        >
          Cancel
        </button>
      </div>
    </dialog>
  )
}
