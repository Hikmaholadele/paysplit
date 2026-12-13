import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface PageHeaderProps {
  title: string
  /** Shows "Dashboard / <title>" breadcrumbs when true. */
  breadcrumb?: boolean
  actions?: ReactNode
}

export function PageHeader({ title, breadcrumb = true, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{title}</h1>
        {breadcrumb && (
          <nav aria-label="Breadcrumb" className="mt-1 text-sm">
            <Link to="/" className="text-primary hover:underline">
              Dashboard
            </Link>
            <span className="mx-2 text-slate-400" aria-hidden="true">/</span>
            <span className="text-muted">{title}</span>
          </nav>
        )}
      </div>
      {actions && <div className="flex gap-3">{actions}</div>}
    </div>
  )
}
