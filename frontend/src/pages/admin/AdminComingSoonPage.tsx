import { Link } from 'react-router-dom'

// Reuse this page for admin features still in development.
export default function AdminComingSoonPage({ title }: { title: string }) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-10 text-primary sm:px-6">
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <h1 className="font-serif text-3xl">{title}</h1>
        <p className="mt-2 text-secondary">This feature is coming soon.</p>

        <Link
          to="/admin/dashboard"
          className="mt-4 inline-block text-sm font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Back to Dashboard
        </Link>
      </div>
    </section>
  )
}
