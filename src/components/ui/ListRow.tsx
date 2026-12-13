import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '../../utils/cn'

interface ListRowProps {
  title: ReactNode
  subtitle?: ReactNode
  /** Icon or avatar on the left. */
  leading?: ReactNode
  /** Value on the right, such as an amount or a badge. */
  trailing?: ReactNode
  /** Makes the whole row a link with a chevron. */
  to?: string
  className?: string
}

/** A single row for compact lists (wallets, beneficiaries, recent activity). */
export function ListRow({ title, subtitle, leading, trailing, to, className }: ListRowProps) {
  const content = (
    <>
      {leading && <span className="shrink-0">{leading}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-ink">{title}</span>
        {subtitle && <span className="block truncate text-sm text-muted">{subtitle}</span>}
      </span>
      {trailing && <span className="shrink-0 text-right">{trailing}</span>}
      {to && <ChevronRight className="size-5 shrink-0 text-subtle-ink" aria-hidden="true" />}
    </>
  )
  const classes = cn('flex min-h-14 items-center gap-3 px-4 py-3', className)

  return to ? (
    <Link to={to} className={cn(classes, 'rounded-control hover:bg-canvas')}>
      {content}
    </Link>
  ) : (
    <div className={classes}>{content}</div>
  )
}
