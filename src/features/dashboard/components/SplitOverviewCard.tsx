import { Lock, Split } from 'lucide-react'
import { Link } from 'react-router'
import { StatusBadge } from '../../../components/ui/Badge'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Section } from '../../../components/ui/Card'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import type { ApiError } from '../../../types/api'
import { formatDate } from '../dates'
import { naira } from '../format'
import type { DashboardSummary, SplitSummary } from '../types'
import { AllocationBar } from './AllocationBar'

interface Props {
  split: SplitSummary | undefined
  loading: boolean
  error: ApiError | null
  onRetry: () => void
  summary: DashboardSummary | undefined
  /** Splits cannot run until KYC is approved (PRD FR-06). */
  restricted: boolean
}

/**
 * Split overview (GET /split-rules/summary, plus the summary's partition
 * and next split run). Read-only: rules are created and edited in Task 9.
 */
export function SplitOverviewCard({ split, loading, error, onRetry, summary, restricted }: Props) {
  return (
    <Section
      title="Salary partition"
      description="How your monthly salary is split"
      actions={
        <Link to="/split-rules" className={buttonClasses({ variant: 'link', size: 'sm' })}>
          See rules
        </Link>
      }
    >
      {loading && !split ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Loading split overview">
          <Skeleton className="h-4" />
          <Skeleton className="h-20" />
        </div>
      ) : error && !split ? (
        <ErrorState className="py-4" title="Split overview unavailable" description="We could not load it right now." onRetry={onRetry} />
      ) : split ? (
        <SplitBody split={split} summary={summary} restricted={restricted} />
      ) : null}
    </Section>
  )
}

function SplitBody({ split, summary, restricted }: { split: SplitSummary; summary: DashboardSummary | undefined; restricted: boolean }) {
  const noRules = (split.activeRules ?? 0) === 0 && (split.pausedRules ?? 0) === 0 && split.segments.length === 0 && !split.totalAllocated
  const baseline = split.monthlyBaseline
  const allocatedPercent = split.percentAllocated ?? (split.totalAllocated !== null && baseline ? (split.totalAllocated / baseline) * 100 : null)

  return (
    <div className="flex flex-col gap-5">
      {restricted && (
        <p className="flex gap-2 rounded-control bg-subtle px-3 py-2 text-sm text-muted">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          You can set up rules now. They are saved as active or paused (there are no drafts) and only run after your identity is approved and a salary credit is confirmed.
        </p>
      )}

      {noRules ? (
        <EmptyState
          className="py-2"
          icon={<Split className="size-6" />}
          title="No split rules yet"
          description="Rules decide how each salary is shared between your wallets and beneficiaries."
          action={
            <Link to="/split-rules" className={buttonClasses({ size: 'sm' })}>
              Go to split rules
            </Link>
          }
        />
      ) : (
        <>
          {split.segments.length > 0 && <AllocationBar segments={split.segments} baseline={baseline} />}

          <dl className="grid grid-cols-2 gap-4 text-sm">
            <Metric label="Monthly salary baseline" value={naira(split.monthlyBaseline)} />
            <Metric label="Total allocated" value={naira(split.totalAllocated)} hint={allocatedPercent !== null ? `${Math.round(allocatedPercent)}% of salary` : undefined} />
            <Metric label="Remaining after splits" value={naira(split.remainder ?? summary?.salaryRemaining ?? null)} />
            <Metric label="To beneficiaries" value={naira(summary?.beneficiaryTransfersTotal ?? null)} />
            <Metric label="Active rules" value={split.activeRules !== null ? String(split.activeRules) : null} />
            <Metric label="Paused rules" value={split.pausedRules !== null ? String(split.pausedRules) : null} />
          </dl>
        </>
      )}

      {summary && (summary.nextSplitRunDate || summary.nextSplitFundStatus) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-sm">
          <span className="text-muted">
            Expected next split run
            <span className="block font-medium text-ink">
              {summary.nextSplitRunDate ? formatDate(summary.nextSplitRunDate) : 'Not scheduled'}
            </span>
          </span>
          {summary.nextSplitFundStatus && <StatusBadge status={summary.nextSplitFundStatus} />}
        </div>
      )}
    </div>
  )
}

function Metric({ label, value, hint }: { label: string; value: string | null; hint?: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="mt-0.5 font-semibold text-ink tabular-nums">
        {value ?? <span className="font-normal text-subtle-ink">Not available</span>}
        {hint && <span className="block text-xs font-normal text-muted">{hint}</span>}
      </dd>
    </div>
  )
}
