import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../utils/cn'

/** White rounded surface with a light border. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-card border border-border bg-surface p-5 sm:p-6', className)} {...props} />
}

interface SectionProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title: ReactNode
  /** Short text under the title. */
  description?: ReactNode
  /** Controls shown on the right of the title, e.g. a "See all" link or filters. */
  actions?: ReactNode
  /** Heading level for the title, to keep the page outline correct. */
  as?: 'h2' | 'h3'
}

/** A titled content block: a card with a header row and body. */
export function Section({ title, description, actions, as: Heading = 'h2', className, children, ...props }: SectionProps) {
  return (
    <section className={cn('rounded-card border border-border bg-surface', className)} {...props}>
      <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <Heading className="text-lg font-medium text-ink">{title}</Heading>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  )
}
