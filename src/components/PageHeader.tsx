import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface PageHeaderProps {
  title: string
  /** Optional line under the title. */
  description?: ReactNode
  /** Shows "Dashboard / <title>" breadcrumbs when true. */
  breadcrumb?: boolean
  /** Page-level actions, e.g. "Add New Rule". */
  actions?: ReactNode
}

/** Page title block used at the top of every signed-in page. */
export function PageHeader({ title, description, breadcrumb = true, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-ink sm:text-3xl">{title}</h1>
        {breadcrumb && (
          <nav aria-label="Breadcrumb" className="mt-1.5 text-sm">
            <ol className="flex items-center gap-2">
              <li>
                <Link to="/" className="text-primary hover:underline">
                  Dashboard
                </Link>
              </li>
              <li aria-hidden="true" className="text-subtle-ink">
                /
              </li>
              <li>
                <span aria-current="page" className="text-muted">
                  {title}
                </span>
              </li>
            </ol>
          </nav>
        )}
        {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  )
}
