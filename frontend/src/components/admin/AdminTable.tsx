import type { ReactNode } from 'react'

interface AdminTableProps {
  headings: readonly string[]
  minWidthClass: string
  children: ReactNode
}

export default function AdminTable({ headings, minWidthClass, children }: AdminTableProps) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
      <table className={`w-full text-left text-sm ${minWidthClass}`}>
        <thead className="border-b border-border bg-background text-secondary">
          <tr>
            {headings.map((heading) => (
              <th key={heading} scope="col" className="px-4 py-3 font-medium">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  )
}
