
import { useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  ChevronDown,
  Heart,
  Search,
  ShoppingCart,
  Bell,
  UserRound,
  Settings,
  BookMarked,
  LogOut,
  Sun,
  Moon,
  Monitor,
  Menu,
  X,
} from 'lucide-react'

import useAuth from '../../hooks/useAuth'
import { useDismissibleDropdown } from '../../hooks/useDismissibleDropdown'
import { useActiveCategories } from '../../hooks/useActiveCategories'
import { useTheme } from '../../hooks/useTheme'
import type { ThemePreference } from '../../context/theme-context'
import { GuestAccountDialog } from './GuestAccountDialog'
import StoreShortcuts from './StoreShortcuts'

function UserHeader({ catalogPath = '/explore' }: { catalogPath?: '/books' | '/explore' }) {
  const { user, logout } = useAuth()
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()

  const {
    isOpen: isProfileOpen,
    setIsOpen: setIsProfileOpen,
    dropdownRef: profileDropdownRef,
    triggerRef: profileTriggerRef,
  } = useDismissibleDropdown()
  const {
    isOpen: isCategoryOpen,
    setIsOpen: setIsCategoryOpen,
    dropdownRef: categoryDropdownRef,
    triggerRef: categoryTriggerRef,
  } = useDismissibleDropdown()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [searchDraft, setSearchDraft] = useState<string | null>(null)
  const [loadCategories, setLoadCategories] = useState(false)
  const { state: categoryState, retry: retryCategories } = useActiveCategories(loadCategories)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [guestAction, setGuestAction] = useState<'wishlist' | 'cart'>('wishlist')
  const guestDialog = useRef<HTMLDialogElement>(null)

  const hasUserAccount = user?.role === 'user'
  const catalogSearch = location.pathname === catalogPath ? location.search : ''
  const selectedCategoryId = new URLSearchParams(catalogSearch).get('categoryId') ?? ''
  const isProfilePage = location.pathname === '/profile'
  const catalogLoginState = { fromCatalog: true, catalogSearch }

  function renderGuestStoreActions(mobile = false) {
    const actions = [
      { action: 'wishlist', label: 'Wishlist', Icon: Heart },
      { action: 'cart', label: 'Cart', Icon: ShoppingCart },
    ] as const
    const className = mobile
      ? 'flex flex-col items-center gap-1 rounded-lg p-2 text-xs text-secondary hover:bg-background hover:text-primary focus-visible:ring-2 focus-visible:ring-accent'
      : 'rounded-lg p-2.5 text-secondary transition hover:bg-background hover:text-primary focus-visible:ring-2 focus-visible:ring-accent'

    return actions.map(({ action, label, Icon }) => {
      const content = (
        <>
          <Icon aria-hidden="true" size={mobile ? 20 : 21} />
          {mobile && label}
        </>
      )

      return (
        <button
          key={action}
          type="button"
          aria-label={label}
          title={label}
          aria-haspopup="dialog"
          className={className}
          onClick={() => {
            setGuestAction(action)
            guestDialog.current?.showModal()
          }}
        >
          {content}
        </button>
      )
    })
  }

  function renderAccountLinks(closeMenu?: () => void) {
    const dashboard = user?.role === 'publisher'
      ? '/publisher/dashboard'
      : user?.role === 'admin' ? '/admin/dashboard' : undefined

    if (dashboard) {
      return (
        <Link to={dashboard} onClick={closeMenu} className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-background focus-visible:ring-2 focus-visible:ring-accent">
          Dashboard
        </Link>
      )
    }

    return (
      <div className="flex flex-wrap items-center gap-2">
        <Link
          to="/login"
          state={catalogLoginState}
          onClick={closeMenu}
          className="rounded-lg px-3 py-2 text-sm font-medium text-secondary hover:bg-background hover:text-primary focus-visible:ring-2 focus-visible:ring-accent"
        >
          Sign in
        </Link>
        <Link
          to="/signup"
          onClick={closeMenu}
          className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-background transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Create account
        </Link>
      </div>
    )
  }

  const searchQuery = searchDraft ?? new URLSearchParams(catalogSearch).get('search') ?? ''

  function catalogDestination(key: 'search' | 'categoryId', value: string) {
    const next = new URLSearchParams(catalogSearch)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page')
    return { pathname: catalogPath, search: next.toString() }
  }

  function renderCategoryLinks(closeMenu: () => void) {
    if (categoryState.status === 'loading') {
      return <p role="status" className="px-3 py-2 text-sm text-secondary">Loading categories…</p>
    }
    if (categoryState.status === 'error') {
      return (
        <div className="px-3 py-2 text-sm">
          <p role="alert" className="text-error">Couldn’t load categories.</p>
          <button type="button" onClick={retryCategories} className="mt-1 underline">Try again</button>
        </div>
      )
    }

    return [{ id: '', name: 'All categories' }, ...categoryState.categories].map((category) => (
      <Link
        key={category.id || 'all'}
        to={catalogDestination('categoryId', category.id)}
        aria-current={location.pathname === catalogPath && selectedCategoryId === category.id ? 'true' : undefined}
        onClick={() => {
          setSearchDraft(null)
          closeMenu()
        }}
        className="block rounded-lg px-3 py-2 text-sm text-secondary transition hover:bg-background hover:text-primary aria-[current=true]:bg-primary aria-[current=true]:text-background"
      >
        {category.name}
      </Link>
    ))
  }

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    navigate(catalogDestination('search', searchQuery.trim().slice(0, 100)))
    setSearchDraft(null)
    setIsMobileMenuOpen(false)
  }

  const handleLogout = async () => {
    setIsLoggingOut(true)
    setLogoutError('')

    try {
      await logout()
      navigate('/login', { replace: true })
    } catch {
      setLogoutError('Unable to contact the server. Please try again.')
    } finally {
      setIsLoggingOut(false)
    }
  }

  const themeOptions: {
    value: ThemePreference
    label: string
    icon: typeof Sun
  }[] = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ]

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-surface text-primary shadow-sm">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-18 items-center justify-between gap-4">
          {/* Brand */}
          <Link
            to={catalogPath === '/books' ? '/' : '/explore'}
            className="flex shrink-0 items-center gap-2"
            aria-label="Ascend home"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-background">
              <BookOpen size={23} />
            </span>
            <span className="font-serif text-2xl">Ascend</span>
          </Link>

          <NavLink
            to={catalogPath}
            end
            className="hidden rounded-lg px-3 py-2 text-sm font-medium text-secondary transition hover:bg-background hover:text-primary aria-[current=page]:bg-primary aria-[current=page]:text-background md:block"
          >
            Explore
          </NavLink>

          {hasUserAccount && (
            <NavLink
              to="/my-books"
              end
              className="hidden shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-secondary transition hover:bg-background hover:text-primary aria-[current=page]:bg-primary aria-[current=page]:text-background md:block"
            >
              My Books
            </NavLink>
          )}

          {/* Desktop categories */}
          <div ref={categoryDropdownRef} className="relative hidden md:block">
            <button
              ref={categoryTriggerRef}
              type="button"
              onClick={() => {
                setLoadCategories(true)
                setIsCategoryOpen((open) => !open)
                setIsProfileOpen(false)
              }}
              aria-expanded={isCategoryOpen}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-secondary transition hover:bg-background hover:text-primary"
            >
              Categories
              <ChevronDown size={16} />
            </button>

            {isCategoryOpen && (
              <div className="absolute left-0 top-full mt-2 max-h-80 w-60 overflow-y-auto rounded-xl border border-border bg-surface p-2 text-primary shadow-lg">
                {renderCategoryLinks(() => setIsCategoryOpen(false))}
              </div>
            )}
          </div>

          {/* Search */}
          <form
            onSubmit={handleSearch}
            className="hidden min-w-0 max-w-xl flex-1 md:flex"
            role="search"
          >
            <label htmlFor="content-search" className="sr-only">
              Search by book title
            </label>
            <div className="flex w-full items-center gap-2 rounded-xl border border-border bg-background px-3 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
              <Search size={19} className="shrink-0 text-muted" />
              <input
                id="content-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchDraft(event.target.value)}
                maxLength={100}
                placeholder="Search by title"
                className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-primary outline-none placeholder:text-muted"
              />
            </div>
          </form>

          {/* Quick actions */}
          {hasUserAccount && <div className="ml-auto"><StoreShortcuts userId={user.id} /></div>}
          <nav
            aria-label="User navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {!hasUserAccount && renderGuestStoreActions()}

            {hasUserAccount ? (
              <>
                <Link
                  to="/notifications"
                  aria-label="Notifications"
                  title="Notifications"
                  className="rounded-lg p-2.5 text-secondary transition hover:bg-background hover:text-primary"
                >
                  <Bell size={21} />
                </Link>

                {/* Profile dropdown */}
                <div ref={profileDropdownRef} className="relative ml-1">
                  <button
                    ref={profileTriggerRef}
                    type="button"
                    onClick={() => {
                      setIsProfileOpen((open) => !open)
                      setIsCategoryOpen(false)
                    }}
                    aria-expanded={isProfileOpen}
                    aria-label="Open profile menu"
                    data-active={isProfilePage || undefined}
                    className="flex items-center gap-2 rounded-xl border border-border p-1.5 pr-2.5 transition hover:bg-background data-[active=true]:border-accent data-[active=true]:bg-accent-soft"
                  >
                    <span className="flex size-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <UserRound size={19} />
                    </span>
                    <ChevronDown size={15} className="text-secondary" />
                  </button>

                  {isProfileOpen && (
                    <div className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-border bg-surface p-2 text-primary shadow-xl">
                      <div className="border-b border-border px-3 py-3">
                        <p className="truncate text-sm font-semibold">
                          {user?.name ?? 'Your account'}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {user?.email}
                        </p>
                      </div>

                      <div className="py-2">
                        <NavLink
                          to="/profile"
                          onClick={() => setIsProfileOpen(false)}
                          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-secondary transition hover:bg-background hover:text-primary aria-[current=page]:bg-primary aria-[current=page]:text-background"
                        >
                          <UserRound size={18} />
                          My Profile
                        </NavLink>

                        <Link
                          to="/settings"
                          onClick={() => setIsProfileOpen(false)}
                          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-secondary transition hover:bg-background hover:text-primary"
                        >
                          <Settings size={18} />
                          Settings
                        </Link>

                        <Link
                          to="/purchases"
                          onClick={() => setIsProfileOpen(false)}
                          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-secondary transition hover:bg-background hover:text-primary"
                        >
                          <BookMarked size={18} />
                          My Purchases
                        </Link>
                      </div>

                      {/* Theme selection */}
                      <div className="border-t border-border py-3">
                        <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                          Appearance
                        </p>
                        <div className="grid grid-cols-3 gap-1">
                          {themeOptions.map(({ value, label, icon: Icon }) => (
                            <button
                              key={value}
                              type="button"
                              onClick={() => setTheme(value)}
                              aria-pressed={theme === value}
                              className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-xs transition ${
                                theme === value
                                  ? 'border-accent bg-accent-soft text-primary'
                                  : 'border-transparent text-secondary hover:bg-background hover:text-primary'
                              }`}
                            >
                              <Icon size={18} />
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="border-t border-border pt-2">
                        {logoutError && (
                          <p role="alert" className="px-3 py-2 text-sm text-error">
                            {logoutError}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={handleLogout}
                          disabled={isLoggingOut}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-error transition hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <LogOut size={18} />
                          {isLoggingOut ? 'Logging out...' : 'Logout'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : renderAccountLinks()}
          </nav>

          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => {
              setLoadCategories(true)
              setIsMobileMenuOpen((open) => !open)
            }}
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileMenuOpen}
            className="rounded-lg p-2 text-secondary transition hover:bg-background hover:text-primary md:hidden"
          >
            {isMobileMenuOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>

        {/* Mobile navigation */}
        {isMobileMenuOpen && (
          <div className="space-y-3 border-t border-border py-4 md:hidden">
            <NavLink
              to={catalogPath}
              end
              onClick={() => setIsMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-secondary hover:bg-background hover:text-primary aria-[current=page]:bg-primary aria-[current=page]:text-background"
            >
              Explore
            </NavLink>
            {hasUserAccount && (
              <NavLink
                to="/my-books"
                end
                onClick={() => setIsMobileMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-secondary hover:bg-background hover:text-primary aria-[current=page]:bg-primary aria-[current=page]:text-background"
              >
                My Books
              </NavLink>
            )}
            <form onSubmit={handleSearch} role="search">
              <label htmlFor="mobile-content-search" className="sr-only">
                Search by book title
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3">
                <Search size={18} className="text-muted" />
                <input
                  id="mobile-content-search"
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchDraft(event.target.value)}
                  maxLength={100}
                  placeholder="Search by title"
                  className="min-w-0 flex-1 bg-transparent py-3 text-sm text-primary outline-none placeholder:text-muted"
                />
              </div>
            </form>

            <p className="px-2 text-xs font-semibold uppercase tracking-wide text-muted">
              Categories
            </p>
            <div className="grid grid-cols-2 gap-1">
              {renderCategoryLinks(() => setIsMobileMenuOpen(false))}
            </div>

            <div className={hasUserAccount ? "grid grid-cols-3 gap-2 border-t border-border pt-3" : "grid grid-cols-2 gap-2 border-t border-border pt-3"}>
              {!hasUserAccount && renderGuestStoreActions(true)}
              {hasUserAccount && (
                <Link
                  to="/notifications"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex flex-col items-center gap-1 rounded-lg p-2 text-xs text-secondary hover:bg-background hover:text-primary"
                >
                  <Bell size={20} />
                  Notifications
                </Link>
              )}
            </div>

            {hasUserAccount ? (
              <div className="border-t border-border pt-3">
                <p className="px-2 text-sm font-semibold">
                  {user?.name ?? 'Your account'}
                </p>
                <p className="truncate px-2 text-xs text-muted">{user?.email}</p>

                <div className="mt-2 grid grid-cols-2 gap-1">
                  <NavLink
                    to="/profile"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="rounded-lg px-2 py-2 text-sm text-secondary hover:bg-background hover:text-primary aria-[current=page]:bg-primary aria-[current=page]:text-background"
                  >
                    My Profile
                  </NavLink>
                  <Link
                    to="/settings"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="rounded-lg px-2 py-2 text-sm text-secondary hover:bg-background hover:text-primary"
                  >
                    Settings
                  </Link>
                  <Link
                    to="/purchases"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="rounded-lg px-2 py-2 text-sm text-secondary hover:bg-background hover:text-primary"
                  >
                    My Purchases
                  </Link>
                </div>

                <p className="px-2 pb-2 pt-4 text-xs font-semibold uppercase tracking-wide text-muted">
                  Appearance
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {themeOptions.map(({ value, label, icon: Icon }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setTheme(value)}
                      aria-pressed={theme === value}
                      className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs ${
                        theme === value
                          ? 'border-accent bg-accent-soft text-primary'
                          : 'border-transparent text-secondary hover:bg-background'
                      }`}
                    >
                      <Icon size={16} />
                      {label}
                    </button>
                  ))}
                </div>

                {logoutError && (
                  <p role="alert" className="px-2 py-2 text-sm text-error">
                    {logoutError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="mt-3 flex w-full items-center gap-3 rounded-lg px-2 py-3 text-sm text-error transition hover:bg-error/10 disabled:opacity-60"
                >
                  <LogOut size={18} />
                  {isLoggingOut ? 'Logging out...' : 'Logout'}
                </button>
              </div>
            ) : (
              <div className="border-t border-border pt-3">
                {renderAccountLinks(() => setIsMobileMenuOpen(false))}
              </div>
            )}
          </div>
        )}
      </div>
      {!hasUserAccount && (
        <GuestAccountDialog
          dialogRef={guestDialog}
          action={guestAction}
          loginState={catalogLoginState}
        />
      )}
    </header>
  )
}

export default UserHeader
