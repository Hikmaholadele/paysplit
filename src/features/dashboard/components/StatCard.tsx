import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Skeleton } from '../../../components/ui/States'

interface StatCardProps {
  label: string
  /** The main value; null shows "Not available". */
  value: ReactNode | null
  loading?: boolean
  /** Left and right parts of the line under the value. */
  footer?: ReactNode
  footerEnd?: ReactNode
  /** Where the chevron in the corner goes. */
  to?: string
  linkLabel?: string
  /** Custom body in place of the value, e.g. a goal progress bar. */
  children?: ReactNode
}

/** A summary figure on the dashboard, styled as the Figma stat cards (light blue fade, chevron). */
export function StatCard({ label, value, loading, footer, footerEnd, to, linkLabel, children }: StatCardProps) {
  return (
    <section className="flex min-h-40 flex-col gap-4 rounded-2xl bg-gradient-to-b from-brand-soft to-canvas p-5">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-base text-ink">{label}</h2>
        {to && (
          <Link to={to} className="-m-1.5 grid size-8 place-items-center rounded-full text-muted hover:bg-white hover:text-ink" aria-label={linkLabel ?? `Open ${label.toLowerCase()}`}>
            <ChevronRight className="size-5" aria-hidden="true" />
          </Link>
        )}
      </div>
      {loading ? (
        <Skeleton className="mt-auto h-9 w-3/4" />
      ) : children ? (
        <div className="mt-auto">{children}</div>
      ) : (
        <p className="mt-auto text-3xl font-medium tracking-tight text-ink tabular-nums">
          {value ?? <span className="text-base font-normal text-subtle-ink">Not available</span>}
        </p>
      )}
      {(footer || footerEnd) && !loading && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <span>{footer}</span>
          {footerEnd && <span>{footerEnd}</span>}
        </div>
      )}
    </section>
  )
}
