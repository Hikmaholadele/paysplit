import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

export type BadgeTone = 'success' | 'danger' | 'warning' | 'info' | 'neutral'

const tones: Record<BadgeTone, string> = {
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
  warning: 'bg-warning-soft text-warning',
  info: 'bg-primary-soft text-primary',
  neutral: 'bg-subtle text-muted border border-border',
}

export function Badge({ tone = 'neutral', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone], className)}>
      {children}
    </span>
  )
}

/**
 * Status values used by the backend across transactions, split runs,
 * rules, beneficiaries, KYC and the salary account.
 */
const statusMap: Record<string, { tone: BadgeTone; label: string }> = {
  success: { tone: 'success', label: 'Successful' },
  successful: { tone: 'success', label: 'Successful' },
  completed: { tone: 'success', label: 'Completed' },
  approved: { tone: 'success', label: 'Approved' },
  active: { tone: 'success', label: 'Active' },
  pending: { tone: 'warning', label: 'Pending' },
  processing: { tone: 'warning', label: 'Processing' },
  pending_review: { tone: 'warning', label: 'Pending review' },
  partially_completed: { tone: 'warning', label: 'Partially completed' },
  skipped: { tone: 'neutral', label: 'Skipped' },
  paused: { tone: 'neutral', label: 'Paused' },
  draft: { tone: 'neutral', label: 'Draft' },
  not_started: { tone: 'neutral', label: 'Not started' },
  in_progress: { tone: 'info', label: 'In progress' },
  not_issued: { tone: 'neutral', label: 'Not issued' },
  closed: { tone: 'neutral', label: 'Closed' },
  failed: { tone: 'danger', label: 'Failed' },
  rejected: { tone: 'danger', label: 'Rejected' },
  reversed: { tone: 'danger', label: 'Reversed' },
  action_required: { tone: 'danger', label: 'Action required' },
  reverification_required: { tone: 'danger', label: 'Re-verification required' },
}

/** Badge for a backend status string. Unknown statuses show as neutral text. */
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const key = status.toLowerCase().replace(/[\s-]+/g, '_')
  const match = statusMap[key]
  const fallback = status.replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
  return <Badge tone={match?.tone ?? 'neutral'}>{label ?? match?.label ?? fallback}</Badge>
}
