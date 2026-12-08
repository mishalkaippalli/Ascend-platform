import { useEffect, useState } from 'react'
import { isAxiosError } from 'axios'
import { Link, useParams } from 'react-router-dom'
import { getAdminUserDetails } from '../../services/admin/userService'
import type { AdminUserDetails } from '../../types/adminUser'

const panelClass = 'space-y-4 rounded-2xl border border-border bg-surface p-5'
const dateFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })

type UserDetailsLoad = { userId: string } & (
  | { user: AdminUserDetails }
  | { error: string; retryable: boolean }
)

export default function AdminUserDetailsPage() {
  const { userId } = useParams<{ userId: string }>()
  const [load, setLoad] = useState<UserDetailsLoad | null>(null)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!userId) return

    const controller = new AbortController()

    async function loadUserDetails(id: string, signal: AbortSignal) {
      try {
        const user = await getAdminUserDetails(id, signal)
        if (!signal.aborted) setLoad({ userId: id, user })
      } catch (error) {
        if (signal.aborted) return

        const status = isAxiosError(error) ? error.response?.status : undefined
        const notFound = status === 404 || status === 400
        setLoad({
          userId: id,
          error: notFound ? 'User not found.' : 'Unable to load user details.',
          retryable: !notFound,
        })
      }
    }

    void loadUserDetails(userId, controller.signal)
    return () => controller.abort()
  }, [userId, retryKey])

  const current = load?.userId === userId ? load : null
  const user = current && 'user' in current ? current.user : null
  const failure = current && 'error' in current ? current : null

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 px-4 py-10 text-primary sm:px-6 lg:px-8">
      <Link
        to="/admin/users"
        className="rounded text-sm font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-accent"
      >
        Back to Users
      </Link>

      <h1 className="break-words font-serif text-3xl sm:text-4xl">{user?.name ?? 'User details'}</h1>

      {userId && !current && <p role="status" className="text-secondary">Loading user details...</p>}
      {(!userId || failure) && (
        <div className={panelClass}>
          <p role="alert" className="text-error">{failure?.error ?? 'User not found.'}</p>
          {failure?.retryable && (
            <button
              type="button"
              className="rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-background focus-visible:ring-2 focus-visible:ring-accent"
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

      {user && (
        <section className={panelClass} aria-labelledby="admin-user-account-information">
          <h2 id="admin-user-account-information" className="text-lg font-semibold">Account information</h2>
          <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-secondary">Email</dt>
              <dd className="mt-1 break-all">{user.email}</dd>
            </div>
            <div>
              <dt className="text-secondary">Email verification</dt>
              <dd className="mt-1">{user.emailVerified ? 'Verified' : 'Unverified'}</dd>
            </div>
            <div>
              <dt className="text-secondary">Account status</dt>
              <dd className="mt-1">
                <span className={`inline-block rounded-full px-3 py-1 font-medium ${user.isActive ? 'bg-success/10 text-success' : 'bg-error/10 text-error'}`}>
                  {user.isActive ? 'Active' : 'Blocked'}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-secondary">Joined</dt>
              <dd className="mt-1">
                <time dateTime={user.createdAt}>{dateFormatter.format(new Date(user.createdAt))}</time>
              </dd>
            </div>
            {user.deactivatedAt && (
              <div>
                <dt className="text-secondary">Blocked on</dt>
                <dd className="mt-1">
                  <time dateTime={user.deactivatedAt}>{dateFormatter.format(new Date(user.deactivatedAt))}</time>
                </dd>
              </div>
            )}
          </dl>
        </section>
      )}
    </div>
  )
}
