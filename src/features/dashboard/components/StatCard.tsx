import type { ReactNode } from 'react'
import { Skeleton } from '../../../components/ui/States'

interface StatCardProps {
  label: string
  icon: ReactNode
  /** The main value; null shows "Not available". */
  value: ReactNode | null
  loading?: boolean
  /** Small line under the value. */
  footer?: ReactNode
  /** Control in the top-right corner, e.g. a show/hide toggle. */
  action?: ReactNode
}

/** A summary figure on the dashboard. */
export function StatCard({ label, icon, value, loading, footer, action }: StatCardProps) {
  return (
    <div className="flex min-h-36 flex-col gap-3 rounded-card border border-border bg-surface p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-primary" aria-hidden="true">
            {icon}
          </span>
          <h2 className="text-sm font-medium text-muted">{label}</h2>
        </div>
        {action}
      </div>
      {loading ? (
        <Skeleton className="h-8 w-3/4" />
      ) : (
        <p className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
          {value ?? <span className="text-base font-normal text-subtle-ink">Not available</span>}
        </p>
      )}
      {footer && !loading && <div className="mt-auto text-sm text-muted">{footer}</div>}
    </div>
  )
}

