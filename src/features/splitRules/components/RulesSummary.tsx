import { Section } from '../../../components/ui/Card'
import { ErrorState, Skeleton } from '../../../components/ui/States'
import type { ApiError } from '../../../types/api'
import { naira } from '../../dashboard/format'
import type { AllocationSegment, SplitSummary } from '../../dashboard/types'

interface Props {
  summary: SplitSummary | undefined
  loading: boolean
  error: ApiError | null
  onRetry: () => void
}

/** Segment colours from the Figma allocation bar, used when the API sends none. */
const PALETTE = ['#33a7f5', '#85caf9', '#000000', '#144362', '#5cb9f7', '#1f6493']
const HATCH = 'repeating-linear-gradient(135deg, rgba(255,255,255,0.28) 0 2px, transparent 2px 7px)'

/**
 * Allocation summary from GET /split-rules/summary, laid out as the Figma
 * Split Rules card: baseline, total allocated, remainder, and an allocation
 * bar with a legend. Beneficiary segments are hatched, wallet segments solid.
 */
export function RulesSummary({ summary, loading, error, onRetry }: Props) {
  if (error && !summary) {
    return (
      <Section title="Allocation summary">
        <ErrorState className="py-4" title="The summary could not be loaded" description="Your rules are listed below." onRetry={onRetry} />
      </Section>
    )
  }
  const s = summary
  if (loading && !s) {
    return (
      <div role="status" aria-label="Loading allocation summary" className="rounded-3xl bg-brand-soft p-6">
        <Skeleton className="h-28" />
      </div>
    )
  }
  if (!s) return null

  const allocatedPercent = s.percentAllocated ?? (s.totalAllocated !== null && s.monthlyBaseline ? (s.totalAllocated / s.monthlyBaseline) * 100 : null)
  const percentOf = (segment: AllocationSegment) => segment.percent ?? (segment.amount !== null && s.monthlyBaseline ? (segment.amount / s.monthlyBaseline) * 100 : 0)
  const colourOf = (segment: AllocationSegment, i: number) => segment.colour ?? PALETTE[i % PALETTE.length]

  return (
    <section aria-labelledby="allocation-summary-title" className="rounded-3xl bg-gradient-to-b from-brand-soft to-surface px-5 py-6 sm:px-7">
      <h2 id="allocation-summary-title" className="sr-only">
        Allocation summary
      </h2>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted">Monthly Salary Baseline</p>
          <p className="mt-1 text-3xl font-medium tracking-tight text-ink tabular-nums">{naira(s.monthlyBaseline) ?? 'Not set'}</p>
        </div>
        <div className="flex gap-6">
          <div>
            <p className="text-sm text-muted">Total Allocated</p>
            <p className="mt-1 text-lg font-medium text-ink tabular-nums">{naira(s.totalAllocated) ?? '—'}</p>
          </div>
          <div>
            <p className="text-sm text-muted">Spend Account Remainder</p>
            <p className="mt-1 text-lg font-medium text-positive tabular-nums">{naira(s.remainder) ?? '—'}</p>
          </div>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-muted">
          Allocation Progress: <span className="font-medium text-ink">{allocatedPercent !== null ? `${Math.round(allocatedPercent)}% of Salary` : 'Not available'}</span>
        </p>
        {s.remainder !== null && <p className="text-muted tabular-nums">{naira(s.remainder)} unallocated</p>}
      </div>
      <div className="mt-2 flex h-6 overflow-hidden rounded-md bg-border" aria-hidden="true">
        {s.segments.map((segment, i) => (
          <span
            key={`${segment.label}-${i}`}
            style={{
              width: `${Math.max(0, Math.min(100, percentOf(segment)))}%`,
              backgroundColor: colourOf(segment, i),
              backgroundImage: segment.kind === 'beneficiary' ? HATCH : undefined,
            }}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink" aria-label="Allocation by rule">
        {s.segments.map((segment, i) => (
          <li key={`${segment.label}-${i}`} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colourOf(segment, i) }} />
            <span>{segment.label}</span>
            <span className="sr-only">
              {segment.kind === 'beneficiary' ? ' (beneficiary)' : segment.kind === 'wallet' ? ' (wallet)' : ''}: {[naira(segment.amount), segment.percent !== null ? `${Math.round(segment.percent)}%` : null].filter(Boolean).join(', ')}
            </span>
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-border" />
          Spend Balance
        </li>
      </ul>
    </section>
  )
}
