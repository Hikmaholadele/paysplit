import { Banknote, PieChart, Split, Wallet } from 'lucide-react'
import { Section } from '../../../components/ui/Card'
import { ErrorState } from '../../../components/ui/States'
import type { ApiError } from '../../../types/api'
import { AllocationBar } from '../../dashboard/components/AllocationBar'
import { StatCard } from '../../dashboard/components/StatCard'
import { naira } from '../../dashboard/format'
import type { SplitSummary } from '../../dashboard/types'

interface Props {
  summary: SplitSummary | undefined
  loading: boolean
  error: ApiError | null
  onRetry: () => void
}

/** Summary cards and allocation bar from GET /split-rules/summary. */
export function RulesSummary({ summary, loading, error, onRetry }: Props) {
  if (error && !summary) {
    return (
      <Section title="Allocation summary">
        <ErrorState className="py-4" title="The summary could not be loaded" description="Your rules are listed below." onRetry={onRetry} />
      </Section>
    )
  }
  const s = summary
  const pending = loading && !s
  const allocatedPercent = s ? (s.percentAllocated ?? (s.totalAllocated !== null && s.monthlyBaseline ? (s.totalAllocated / s.monthlyBaseline) * 100 : null)) : null
  const counts = s && (s.activeRules !== null || s.pausedRules !== null) ? `${s.activeRules ?? 0} active · ${s.pausedRules ?? 0} paused` : null

  return (
    <section aria-label="Allocation summary" className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Monthly salary baseline" icon={<Banknote className="size-4" />} value={naira(s?.monthlyBaseline)} loading={pending} />
        <StatCard
          label="Total allocated"
          icon={<PieChart className="size-4" />}
          value={naira(s?.totalAllocated)}
          loading={pending}
          footer={allocatedPercent !== null ? `${Math.round(allocatedPercent)}% of baseline` : undefined}
        />
        <StatCard label="Remaining in salary account" icon={<Wallet className="size-4" />} value={naira(s?.remainder)} loading={pending} />
        <StatCard label="Rules" icon={<Split className="size-4" />} value={counts} loading={pending} />
      </div>
      {s && s.segments.length > 0 && (
        <div className="rounded-card border border-border bg-surface p-5">
          <h2 className="mb-3 text-sm font-medium text-muted">Allocation by rule</h2>
          <AllocationBar segments={s.segments} baseline={s.monthlyBaseline} />
        </div>
      )}
    </section>
  )
}
