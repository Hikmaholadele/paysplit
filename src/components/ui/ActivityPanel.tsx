import { Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

interface Props {
  /** Heading id, so the section is labelled by its title. */
  id: string
  title: ReactNode
  /** Search box (omit when the endpoint has no search). */
  search?: { value: string; onChange: (value: string) => void; label: string }
  /** Filter tabs shown next to the search box. */
  filters?: ReactNode
  /** Extra header actions, e.g. Export. */
  actions?: ReactNode
  /** "Showing N of M …" text. */
  summary?: ReactNode
  pagination?: ReactNode
  busy?: boolean
  headingLevel?: 'h2' | 'h3'
  className?: string
  children: ReactNode
}

/**
 * The grey rounded table panel used throughout the Web Design ("All Wallet
 * Activity", "Transaction & Splits History", "All Beneficiary"): title,
 * search and filter tabs on top, a white table card, then the count and pager.
 */
export function ActivityPanel({ id, title, search, filters, actions, summary, pagination, busy, headingLevel: Heading = 'h2', className, children }: Props) {
  return (
    <section aria-labelledby={id} className={cn('flex min-w-0 flex-col rounded-3xl border border-border bg-subtle p-2', className)}>
      <div className="flex flex-col gap-3 px-3 pt-2 pb-3 sm:px-4 lg:flex-row lg:items-center lg:justify-between">
        <Heading id={id} className="text-lg text-ink">
          {title}
        </Heading>
        {(search || filters || actions) && (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            {search && (
              <label className="relative block">
                <span className="sr-only">{search.label}</span>
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle-ink" aria-hidden="true" />
                <input
                  type="search"
                  value={search.value}
                  onChange={(event) => search.onChange(event.target.value.slice(0, 100))}
                  placeholder="Search"
                  className="h-10 w-full rounded-control border border-border bg-surface pr-3 pl-9 text-sm text-ink placeholder:text-subtle-ink sm:w-44"
                />
              </label>
            )}
            {filters}
            {actions}
          </div>
        )}
      </div>
      <div className={cn(busy && 'opacity-60')} aria-busy={busy || undefined}>
        {children}
      </div>
      {(summary || pagination) && (
        <div className="flex flex-col gap-3 px-3 pt-3 pb-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <p className="text-muted" aria-live="polite">
            {summary}
          </p>
          {pagination}
        </div>
      )}
    </section>
  )
}

