import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'

interface PageHeaderProps {
  title: string
  /** Optional line under the title. */
  description?: ReactNode
  /** Shows "Dashboard / <title>" breadcrumbs when true. */
  breadcrumb?: boolean
  /** Extra breadcrumb levels between Dashboard and the current page. */
  trail?: { label: string; to: string }[]
  /** Last breadcrumb, when it differs from the title. */
  current?: string
  /** Page-level actions, e.g. "Add New Rule". */
  actions?: ReactNode
  /** Heading level for the title. Detail pages use "p" so the item name stays the page's only h1. */
  titleAs?: 'h1' | 'p'
}

/** Page title block used at the top of every signed-in page. */
export function PageHeader({ title, description, breadcrumb = true, trail = [], current, actions, titleAs: Title = 'h1' }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <Title className="text-2xl font-medium tracking-tight text-ink sm:text-3xl">{title}</Title>
        {breadcrumb && (
          <nav aria-label="Breadcrumb" className="mt-1.5 text-sm">
            <ol className="flex min-w-0 flex-wrap items-center gap-2">
              <li>
                <Link to="/" className="text-primary hover:underline">
                  Dashboard
                </Link>
              </li>
              {trail.map((item) => (
                <Fragment key={item.to}>
                  <li aria-hidden="true" className="text-subtle-ink">
                    /
                  </li>
                  <li>
                    <Link to={item.to} className="text-primary hover:underline">
                      {item.label}
                    </Link>
                  </li>
                </Fragment>
              ))}
              <li aria-hidden="true" className="text-subtle-ink">
                /
              </li>
              <li className="min-w-0">
                <span aria-current="page" className="block truncate text-muted">
                  {current ?? title}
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
