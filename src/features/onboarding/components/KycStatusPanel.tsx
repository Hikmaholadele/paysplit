import { CircleCheck, CircleX, Clock } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { StatusBadge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Card } from '../../../components/ui/Card'
import { cn } from '../../../utils/cn'

export type PanelState = 'pending_review' | 'approved' | 'rejected'

const content: Record<PanelState, { icon: ReactNode; ring: string; title: string; body: string }> = {
  pending_review: {
    icon: <Clock className="size-7" />,
    ring: 'bg-warning-soft text-warning',
    title: 'Your verification is being reviewed',
    body: 'We have received your details. Most checks finish within minutes, but some need a manual review. Until you are approved you can look around and prepare wallets and draft split rules, but salary splits and transfers stay locked.',
  },
  approved: {
    icon: <CircleCheck className="size-7" />,
    ring: 'bg-success-soft text-success',
    title: 'Identity approved',
    body: 'Your identity is verified. Next, we set up your salary account so your employer can pay you into PaySplit.',
  },
  rejected: {
    icon: <CircleX className="size-7" />,
    ring: 'bg-danger-soft text-danger',
    title: 'We could not verify your identity',
    body: 'Your verification was not approved.',
  },
}

interface KycStatusPanelProps {
  state: PanelState
  /** Backend reason, shown under the main message. */
  reason?: string | null
  onRefresh?: () => void
  refreshing?: boolean
  /** Shown for a rejection the backend lets the user retry. */
  onTryAgain?: () => void
  children?: ReactNode
}

/** Result screen for KYC states that need no form: pending review, approved, rejected. */
export function KycStatusPanel({ state, reason, onRefresh, refreshing, onTryAgain, children }: KycStatusPanelProps) {
  const item = content[state]
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Move focus to the result so screen reader users hear it.
  useEffect(() => {
    headingRef.current?.focus()
  }, [state])
  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col items-center gap-3 py-10 text-center">
        <span className={cn('grid size-14 place-items-center rounded-full', item.ring)} aria-hidden="true">
          {item.icon}
        </span>
        <StatusBadge status={state} />
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold text-ink focus:outline-none">
          {item.title}
        </h2>
        <p className="max-w-lg text-sm text-muted">{item.body}</p>
        {reason && (
          <p className="max-w-lg text-sm text-ink">
            <span className="font-medium">Reason: </span>
            {reason}
          </p>
        )}
        {state === 'rejected' && !onTryAgain && (
          <p className="max-w-lg text-sm text-muted">
            You cannot retry online. Please contact PaySplit support so we can help you finish verification.
          </p>
        )}
        <div className="mt-3 flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row">
          <Link to="/" className={buttonClasses({ variant: state === 'approved' ? 'primary' : 'secondary', size: 'lg' })}>
            Go to dashboard
          </Link>
          {state === 'pending_review' && onRefresh && (
            <Button size="lg" loading={refreshing} onClick={onRefresh}>
              Check status
            </Button>
          )}
          {state === 'rejected' && onTryAgain && (
            <Button size="lg" onClick={onTryAgain}>
              Try again
            </Button>
          )}
        </div>
      </Card>
      {children}
    </div>
  )
}
