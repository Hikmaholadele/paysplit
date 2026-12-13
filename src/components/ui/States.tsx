import { CircleAlert, CircleCheck, Inbox, Info, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'
import { Button } from './Button'
import { Spinner } from './Spinner'

/** Centered spinner with a message, announced politely to screen readers. */
export function LoadingState({ message = 'Loading…', className }: { message?: string; className?: string }) {
  return (
    <div role="status" className={cn('flex flex-col items-center justify-center gap-3 py-12 text-sm text-muted', className)}>
      <Spinner className="size-6 text-brand" />
      <span>{message}</span>
    </div>
  )
}

/** Grey placeholder block for skeleton loading layouts. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-control bg-border', className)} aria-hidden="true" />
}

interface StateProps {
  title: string
  description?: ReactNode
  icon?: ReactNode
  /** A call to action, e.g. a "Create a wallet" button. */
  action?: ReactNode
  className?: string
}

/** Shown when a list or section has nothing to display yet. */
export function EmptyState({ title, description, icon, action, className }: StateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-4 py-12 text-center', className)}>
      <span className="mb-1 grid size-12 place-items-center rounded-full bg-brand-soft text-primary" aria-hidden="true">
        {icon ?? <Inbox className="size-6" />}
      </span>
      <h3 className="text-base font-medium text-ink">{title}</h3>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

/** Shown when loading failed. Offers a retry when `onRetry` is given. */
export function ErrorState({
  title = 'Something went wrong',
  description = 'We could not load this information. Please try again.',
  onRetry,
  className,
}: Partial<Omit<StateProps, 'icon' | 'action'>> & { onRetry?: () => void }) {
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center gap-2 px-4 py-12 text-center', className)}>
      <span className="mb-1 grid size-12 place-items-center rounded-full bg-danger-soft text-danger" aria-hidden="true">
        <CircleAlert className="size-6" />
      </span>
      <h3 className="text-base font-medium text-ink">{title}</h3>
      <p className="max-w-sm text-sm text-muted">{description}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

/** Full success confirmation, e.g. after a completed flow. */
export function SuccessState({ title, description, action, className }: Omit<StateProps, 'icon'>) {
  return (
    <div role="status" className={cn('flex flex-col items-center justify-center gap-2 px-4 py-12 text-center', className)}>
      <span className="mb-1 grid size-14 place-items-center rounded-full bg-success-soft text-success" aria-hidden="true">
        <CircleCheck className="size-7" />
      </span>
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

type AlertTone = 'info' | 'success' | 'warning' | 'error'

const alertStyles: Record<AlertTone, { box: string; icon: ReactNode }> = {
  info: { box: 'border-brand/40 bg-brand-soft', icon: <Info className="size-5 text-primary" /> },
  success: { box: 'border-success/30 bg-success-soft', icon: <CircleCheck className="size-5 text-success" /> },
  warning: { box: 'border-warning/30 bg-warning-soft', icon: <TriangleAlert className="size-5 text-warning" /> },
  error: { box: 'border-danger/30 bg-danger-soft', icon: <CircleAlert className="size-5 text-danger" /> },
}

/**
 * Inline message banner. Errors use role="alert" so they are announced;
 * other tones use role="status".
 */
export function Alert({
  tone = 'info',
  title,
  children,
  action,
  className,
}: {
  tone?: AlertTone
  title?: string
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  const style = alertStyles[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex flex-col gap-3 rounded-card border p-4 sm:flex-row sm:items-center', style.box, className)}
    >
      <div className="flex flex-1 gap-3">
        <span className="mt-0.5 shrink-0" aria-hidden="true">
          {style.icon}
        </span>
        <div className="text-sm">
          {title && <p className="font-medium text-ink">{title}</p>}
          {children && <div className="text-muted">{children}</div>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
