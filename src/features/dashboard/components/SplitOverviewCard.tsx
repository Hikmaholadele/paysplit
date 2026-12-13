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

interface Props {
  split: SplitSummary | undefined
  loading: boolean
  error: ApiError | null
  onRetry: () => void
  summary: DashboardSummary | undefined
  /** Splits cannot run until KYC is approved (PRD FR-06). */
  restricted: boolean
}

const fallbackColours = ['bg-primary', 'bg-coral', 'bg-positive', 'bg-warning', 'bg-brand']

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
  const segmentPercent = (amount: number | null, percent: number | null) =>
    percent ?? (amount !== null && baseline ? (amount / baseline) * 100 : 0)
  const allocatedPercent = split.percentAllocated ?? (split.totalAllocated !== null && baseline ? (split.totalAllocated / baseline) * 100 : null)

  return (
    <div className="flex flex-col gap-5">
      {restricted && (
        <p className="flex gap-2 rounded-control bg-subtle px-3 py-2 text-sm text-muted">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          You can draft rules now. Splits run only after your identity is approved.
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
          {split.segments.length > 0 && (
            <div>
              <div className="flex h-3 overflow-hidden rounded-full bg-border" aria-hidden="true">
                {split.segments.map((s, i) => (
                  <span
                    key={`${s.label}-${i}`}
                    className={s.colour ? undefined : fallbackColours[i % fallbackColours.length]}
                    style={{ width: `${Math.max(0, Math.min(100, segmentPercent(s.amount, s.percent)))}%`, backgroundColor: s.colour ?? undefined }}
                  />
                ))}
              </div>
              <ul className="mt-3 grid gap-2 text-sm" aria-label="Allocation by rule">
                {split.segments.map((s, i) => (
                  <li key={`${s.label}-${i}`} className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`size-2.5 shrink-0 rounded-full ${s.colour ? '' : fallbackColours[i % fallbackColours.length]}`}
                        style={{ backgroundColor: s.colour ?? undefined }}
                      />
                      <span className="truncate text-ink">{s.label}</span>
                    </span>
                    <span className="shrink-0 text-muted tabular-nums">
                      {s.amount !== null ? naira(s.amount) : null}
                      {s.percent !== null ? `${s.amount !== null ? ' · ' : ''}${Math.round(s.percent)}%` : null}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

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
