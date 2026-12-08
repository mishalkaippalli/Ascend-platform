import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { getAdminUsers, updateAdminUserAccountStatus } from '../../services/admin/userService'
import type { AdminUserListItem, AdminUserListResult, GetAdminUsersParams } from '../../types/adminUser'

const inputClass = 'w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/20'
const buttonClass = 'rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium hover:bg-background focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40'
const dateFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })

export default function AdminUsersPage() {
  const [query, setQuery] = useState<GetAdminUsersParams>({
    page: 1,
    limit: 10,
    sort: 'newest',
  })
  const [searchInput, setSearchInput] = useState('')
  const [load, setLoad] = useState<{
    query: GetAdminUsersParams
    result: AdminUserListResult | null
    error: string | null
  } | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [selectedUser, setSelectedUser] = useState<AdminUserListItem | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const current = load?.query === query ? load : null

  useEffect(() => {
    const controller = new AbortController()

    getAdminUsers(query, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return

        const lastPage = Math.max(1, result.pagination.totalPages)
        if (query.page > lastPage && result.users.length === 0) {
          setQuery((previous) => previous === query ? { ...previous, page: lastPage } : previous)
          return
        }

        setLoad({ query, result, error: null })
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoad((previous) => ({
            query,
            result: previous?.query === query ? previous.result : null,
            error: 'Unable to load users.',
          }))
        }
      })

    return () => controller.abort()
  }, [query, reloadKey])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!selectedUser || !dialog) return

    dialog.showModal()
    return () => dialog.close()
  }, [selectedUser])

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setQuery((previous) => ({ ...previous, page: 1, search: searchInput.trim() }))
  }

  function openAccountAction(user: AdminUserListItem) {
    setActionError(null)
    setActionNotice(null)
    setSelectedUser(user)
  }

  async function confirmAccountAction() {
    if (!selectedUser || isSaving) return

    setIsSaving(true)
    setActionError(null)
    try {
      const saved = await updateAdminUserAccountStatus(selectedUser.id, !selectedUser.isActive)

      setLoad((previous) => {
        if (previous?.query !== query || !previous.result) return previous

        const matchesStatus = !query.accountStatus || saved.isActive === (query.accountStatus === 'active')
        const { users, pagination } = previous.result
        const updatedUsers = users
          .map((user) => user.id === saved.id ? { ...user, isActive: saved.isActive } : user)
          .filter((user) => user.id !== saved.id || matchesStatus)
        const total = pagination.total - (users.length - updatedUsers.length)

        return {
          ...previous,
          result: {
            users: updatedUsers,
            pagination: { ...pagination, total, totalPages: Math.ceil(total / pagination.limit) },
          },
        }
      })

      setSelectedUser(null)
      setActionNotice(`${selectedUser.name} was ${saved.isActive ? 'unblocked' : 'blocked'}.`)
      setReloadKey((value) => value + 1)
    } catch {
      setActionError('Unable to update this account. Try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 px-4 py-10 text-primary sm:px-6 lg:px-8">
      <h1 className="font-serif text-3xl sm:text-4xl">Users</h1>

      <div className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_12rem_12rem]">
        <form onSubmit={handleSearch} className="space-y-1.5">
          <label htmlFor="admin-user-search" className="block text-sm font-medium">
            Name or email
          </label>
          <div className="flex gap-2">
            <input
              id="admin-user-search"
              type="search"
              className={inputClass}
              value={searchInput}
              maxLength={100}
              onChange={(event) => setSearchInput(event.target.value)}
            />
            <button type="submit" className={buttonClass}>Search</button>
          </div>
        </form>

        <label className="block space-y-1.5 text-sm font-medium">
          <span className="block">Account status</span>
          <select
            value={query.accountStatus ?? 'all'}
            className={inputClass}
            onChange={(event) => {
              const status = event.target.value
              setQuery((previous) => ({
                ...previous,
                page: 1,
                accountStatus: status === 'active' || status === 'blocked' ? status : undefined,
              }))
            }}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </select>
        </label>

        <label className="block space-y-1.5 text-sm font-medium">
          <span className="block">Join date</span>
          <select
            value={query.sort ?? 'newest'}
            className={inputClass}
            onChange={(event) => {
              const sort = event.target.value === 'oldest' ? 'oldest' : 'newest'
              setQuery((previous) => ({ ...previous, page: 1, sort }))
            }}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </label>
      </div>

      {!current && (
        <p role="status" className="rounded-2xl border border-border bg-surface p-6 text-secondary">
          Loading users...
        </p>
      )}

      {current?.error && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-6">
          <p role="alert" className="text-error">{current.error}</p>
          <button
            type="button"
            className={buttonClass}
            onClick={() => setReloadKey((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {actionNotice && <p role="status" className="text-sm text-success">{actionNotice}</p>}

      {current?.result && (
        <section aria-label="User results" className="space-y-4">
          <p className="text-sm text-secondary">
            {current.result.pagination.total} {current.result.pagination.total === 1 ? 'user' : 'users'}
          </p>

          {current.result.users.length === 0 ? (
            <p className="rounded-2xl border border-border bg-surface p-6 text-secondary">
              {query.page === 1 ? 'No users match your filters.' : 'No users on this page.'}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
              <table className="w-full min-w-[42rem] text-left text-sm">
                <thead className="border-b border-border bg-background text-secondary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Name</th>
                    <th scope="col" className="px-4 py-3 font-medium">Email</th>
                    <th scope="col" className="px-4 py-3 font-medium">Email verification</th>
                    <th scope="col" className="px-4 py-3 font-medium">Account status</th>
                    <th scope="col" className="px-4 py-3 font-medium">Joined</th>
                      <th scope="col" className="px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {current.result.users.map((user) => (
                    <tr key={user.id}>
                      <th scope="row" className="break-words px-4 py-3 font-semibold">
                        <Link
                          to={`/admin/users/${encodeURIComponent(user.id)}`}
                          className="rounded underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          {user.name}
                        </Link>
                      </th>
                      <td className="break-all px-4 py-3 text-secondary">{user.email}</td>
                      <td className="px-4 py-3 text-secondary">{user.emailVerified ? 'Verified' : 'Unverified'}</td>
                      <td className={user.isActive ? 'px-4 py-3 font-medium text-success' : 'px-4 py-3 font-medium text-error'}>
                        {user.isActive ? 'Active' : 'Blocked'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-secondary">
                        <time dateTime={user.createdAt}>{dateFormatter.format(new Date(user.createdAt))}</time>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          aria-label={`${user.isActive ? 'Block' : 'Unblock'} ${user.name}`}
                          className={`${buttonClass} ${user.isActive ? 'text-error' : 'text-primary'}`}
                          onClick={() => openAccountAction(user)}
                        >
                          {user.isActive ? 'Block' : 'Unblock'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(current.result.pagination.totalPages > 1 || query.page > 1) && (
            <nav aria-label="User pages" className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                className={buttonClass}
                disabled={query.page === 1}
                onClick={() => setQuery((previous) => ({ ...previous, page: previous.page - 1 }))}
              >
                Previous
              </button>
              <p className="text-sm text-secondary">Page {current.result.pagination.page}</p>
              <button
                type="button"
                className={buttonClass}
                disabled={query.page >= current.result.pagination.totalPages}
                onClick={() => setQuery((previous) => ({ ...previous, page: previous.page + 1 }))}
              >
                Next
              </button>
            </nav>
          )}
        </section>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="admin-user-account-title"
        className="m-auto w-[calc(100%_-_2rem)] max-w-md rounded-2xl border border-border bg-surface p-6 text-primary shadow-xl backdrop:bg-black/50"
        onCancel={(event) => {
          event.preventDefault()
          if (!isSaving) setSelectedUser(null)
        }}
      >
        {selectedUser && (
          <>
            <h2 id="admin-user-account-title" className="text-xl font-semibold">
              {selectedUser.isActive ? 'Block' : 'Unblock'} {selectedUser.name}?
            </h2>
            <p className="mt-2 text-sm text-secondary">
              {selectedUser.isActive
                ? 'This user will lose access to their account.'
                : 'This user will regain access to their account.'}
            </p>
            {actionError && <p role="alert" className="mt-3 text-sm text-error">{actionError}</p>}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" className={buttonClass} disabled={isSaving} onClick={() => setSelectedUser(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={`${buttonClass} ${selectedUser.isActive ? 'text-error' : 'text-primary'}`}
                disabled={isSaving}
                onClick={() => void confirmAccountAction()}
              >
                {isSaving ? 'Saving...' : selectedUser.isActive ? 'Block user' : 'Unblock user'}
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  )
}
