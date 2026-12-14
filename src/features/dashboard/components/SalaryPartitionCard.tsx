import { ChevronRight, PieChart } from 'lucide-react'
import { Link } from 'react-router'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { formatNaira } from '../../../utils/money'
import type { DashboardSummary } from '../types'

interface Props {
  summary: DashboardSummary | undefined
  loading: boolean
  failed: boolean
  onRetry: () => void
  hidden: boolean
}

const RADIUS = 70
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/**
 * "Salary Partition" from the Figma dashboard: a ring showing how this
 * month's salary is shared between wallets, beneficiaries and what stays in
 * the salary account (the summary's "partition" figures). Nothing is drawn
 * from guessed values: a missing figure counts as not available.
 */
export function SalaryPartitionCard({ summary, loading, failed, onRetry, hidden }: Props) {
  const beneficiaries = summary?.beneficiaryTransfersTotal ?? null
  const remaining = summary?.salaryRemaining ?? null
  // The wallet share must be this salary's allocation, not today's wallet balances
  // (those include earlier months and money moved back). Use the partition's own
  // figure, else split allocation minus beneficiary transfers.
  const allocated = summary?.totalAllocated ?? null
  const wallets =
    summary?.partitionWallets ??
    (allocated !== null && beneficiaries !== null && allocated >= beneficiaries ? allocated - beneficiaries : null)
  // Shares and "% Left" only when all three parts are known; a partial ring would misstate them.
  const complete = wallets !== null && beneficiaries !== null && remaining !== null
  const total = complete ? wallets + beneficiaries + remaining : 0
  const share = (value: number | null) => (total > 0 && value ? value / total : 0)
  const leftPercent = total > 0 && remaining !== null ? Math.round((remaining / total) * 100) : null
  const mask = (value: number | null) => (value === null ? '—' : hidden ? '₦ ••••' : formatNaira(value, { decimals: false }))

  const segments = [
    { key: 'wallets', value: share(wallets), colour: 'var(--color-brand)' },
    { key: 'beneficiaries', value: share(beneficiaries), colour: 'var(--color-ink)' },
  ]
  let offset = 0

  return (
    <section aria-labelledby="partition-title" className="flex flex-col rounded-3xl border border-border bg-canvas p-2">
      <div className="flex items-center justify-between px-4 pt-3 pb-4">
        <h2 id="partition-title" className="text-lg text-ink">
          Salary Partition
        </h2>
        <Link to="/split-rules" className="flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          See rules <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <div className="flex flex-1 flex-col rounded-2xl border border-border bg-surface p-4">
        {loading ? (
          <div role="status" aria-label="Loading salary partition" className="flex flex-col items-center gap-4 py-6">
            <Skeleton className="size-44 rounded-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : failed ? (
          <ErrorState className="py-6" title="Salary partition unavailable" description="We could not load it right now." onRetry={onRetry} />
        ) : wallets === null && beneficiaries === null && remaining === null ? (
          <EmptyState className="py-6" icon={<PieChart className="size-6" />} title="No partition yet" description="Once your salary arrives and rules run, you will see how it is shared here." />
        ) : (
          <>
            <figure className="relative mx-auto my-4 grid size-52 place-items-center">
              <svg viewBox="0 0 180 180" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
                <circle cx="90" cy="90" r={RADIUS} fill="none" stroke="var(--color-border)" strokeWidth="9" />
                {segments.map((segment) => {
                  const length = segment.value * CIRCUMFERENCE
                  const circle = (
                    <circle
                      key={segment.key}
                      cx="90"
                      cy="90"
                      r={RADIUS}
                      fill="none"
                      stroke={segment.colour}
                      strokeWidth="9"
                      strokeLinecap={length > 0 ? 'round' : undefined}
                      strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                      strokeDashoffset={-offset}
                    />
                  )
                  offset += length
                  return circle
                })}
                <circle cx="90" cy="90" r="56" fill="none" stroke="var(--color-border-strong)" strokeOpacity="0.35" strokeDasharray="2 3" />
              </svg>
              <figcaption className="relative text-center">
                <span className="block text-xs text-ink">Salary Remaining</span>
                <span className="block text-2xl font-medium tracking-tight text-ink tabular-nums">{mask(remaining)}</span>
                {leftPercent !== null && <span className="block text-xs text-positive">{leftPercent}% Left</span>}
              </figcaption>
            </figure>
            <ul className="mt-auto grid grid-cols-2 gap-3">
              <PartitionLink to="/destinations" label="Wallets" value={mask(wallets)} colour="bg-brand" />
              <PartitionLink to="/destinations?tab=beneficiaries" label="Beneficiaries" value={mask(beneficiaries)} colour="bg-ink" />
            </ul>
          </>
        )}
      </div>
    </section>
  )
}

function PartitionLink({ to, label, value, colour }: { to: string; label: string; value: string; colour: string }) {
  return (
    <li>
      <Link to={to} className="flex items-center gap-3 rounded-control p-1 hover:bg-subtle">
        <span aria-hidden="true" className={`h-10 w-1 shrink-0 rounded-full ${colour}`} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium break-words text-ink tabular-nums sm:text-base">{value}</span>
          <span className="block text-xs text-muted">{label}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden="true" />
      </Link>
    </li>
  )
}
