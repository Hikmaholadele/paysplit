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

/**
 * A titled content block in the Web Design's nested style: a light grey
 * panel holding the title, with the content on a white card inside
 * ("Personal details", "Salary Income Source", "Notifications", "Security").
 */
export function Section({ title, description, actions, as: Heading = 'h2', className, children, ...props }: SectionProps) {
  return (
    <section className={cn('flex min-w-0 flex-col rounded-3xl border border-border bg-subtle p-2', className)} {...props}>
      <div className="flex flex-col gap-2 px-3 pt-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Heading className="text-base text-ink sm:text-lg">{title}</Heading>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">{children}</div>
    </section>
  )
}
