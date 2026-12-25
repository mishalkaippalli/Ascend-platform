import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'

export default function RouteErrorPage() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404

  return (
    <main className="grid min-h-screen place-items-center bg-background px-6 py-12 text-primary">
      <section className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <div role="alert">
          <h1 className="font-serif text-3xl">
            {notFound ? 'Page not found' : 'This page couldn’t load'}
          </h1>
          <p className="mt-3 text-secondary">
            {notFound
              ? 'Check the address or return to the homepage.'
              : 'Reload the page to try again, or return to the homepage.'}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {!notFound && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-primary px-4 py-2 font-medium text-background transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
            >
              Reload page
            </button>
          )}
          <Link
            to="/"
            className="rounded-lg border border-border px-4 py-2 font-medium transition hover:bg-background focus-visible:ring-2 focus-visible:ring-accent"
          >
            Go to Home
          </Link>
        </div>
      </section>
    </main>
  )
}
