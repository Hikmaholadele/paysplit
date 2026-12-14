import { ChartColumn, ChevronDown, Table2 } from 'lucide-react'
import { useCallback, useId, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { cn } from '../../../utils/cn'
import { formatNaira } from '../../../utils/money'
import { dashboardApi } from '../api'
import type { CashFlow, CashFlowBucket, CashFlowRange } from '../types'

const RANGES: Array<{ value: CashFlowRange; label: string }> = [
  { value: '9m', label: 'Last 9 months' },
  { value: '6m', label: 'Last 6 months' },
  { value: '30d', label: 'Last 30 days' },
]

const compact = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', notation: 'compact', maximumFractionDigits: 1 })
const short = (kobo: number) => compact.format(kobo / 100)

/**
 * "Salary Allocation & Split Cash Flow" (GET /dashboard/cash-flow), styled
 * as the Figma chart: money moved to wallets rises above a dashed zero line
 * in blue, money sent to beneficiaries falls below it in black, and the
 * headline is the salary received in the chosen period. Each period is a
 * focusable button with its figures in the accessible name and a tooltip;
 * a table view lists all values for screen reader and keyboard users.
 */
export function CashFlowChart({ range, onRangeChange }: { range: CashFlowRange; onRangeChange: (range: CashFlowRange) => void }) {
  const [showTable, setShowTable] = useState(false)
  const load = useCallback(() => dashboardApi.cashFlow(range), [range])
  const { data, error, loading, reload } = useResource(load)
  const selectId = useId()
  const income = data ? data.buckets.reduce((sum, b) => sum + b.income, 0) : null

  return (
    <section aria-labelledby={`${selectId}-title`} className="flex flex-col gap-4 rounded-3xl p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id={`${selectId}-title`} className="text-lg text-ink">
            Salary Allocation &amp; Split Cash Flow
          </h2>
          <p className="mt-2 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-medium tracking-tight text-ink tabular-nums">{income === null ? '—' : formatNaira(income)}</span>
            <span className="text-xs text-muted">salary received, {range === '30d' ? 'daily' : 'monthly'} (Lagos time)</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 sm:ml-auto sm:justify-end">
          {data && <Legend breakdown={data.hasBreakdown} />}
          <label htmlFor={selectId} className="sr-only">
            Cash flow period
          </label>
          <span className="relative">
            <select
              id={selectId}
              value={range}
              onChange={(event) => onRangeChange(event.target.value as CashFlowRange)}
              className="h-10 appearance-none rounded-control border border-border bg-subtle pr-9 pl-3.5 text-sm text-ink"
            >
              {RANGES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted" aria-hidden="true" />
          </span>
        </div>
      </div>
      {loading && !data ? (
        <div role="status" aria-label="Loading cash flow">
          <Skeleton className="h-72" />
        </div>
      ) : error && !data ? (
        <ErrorState className="py-8" title="We could not load your cash flow" description="The rest of your dashboard is unaffected." onRetry={reload} />
      ) : data ? (
        <CashFlowBody data={data} showTable={showTable} onToggleTable={() => setShowTable((v) => !v)} updating={loading} />
      ) : null}
    </section>
  )
}

function Legend({ breakdown }: { breakdown: boolean }) {
  return (
    <ul className="flex flex-wrap gap-4 text-sm text-ink" aria-label="Legend">
      {breakdown && (
        <li className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-brand" aria-hidden="true" />
          Wallets
        </li>
      )}
      <li className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-ink" aria-hidden="true" />
        {breakdown ? 'Beneficiaries' : 'Allocated out'}
      </li>
    </ul>
  )
}

function totals(buckets: CashFlowBucket[]) {
  return buckets.reduce(
    (sum, b) => ({ income: sum.income + b.income, wallets: sum.wallets + b.wallets, beneficiaries: sum.beneficiaries + b.beneficiaries, outgoing: sum.outgoing + b.outgoing }),
    { income: 0, wallets: 0, beneficiaries: 0, outgoing: 0 },
  )
}

function CashFlowBody({ data, showTable, onToggleTable, updating }: { data: CashFlow; showTable: boolean; onToggleTable: () => void; updating: boolean }) {
  const chartId = useId()
  const sum = totals(data.buckets)
  if (data.buckets.length === 0 || (sum.income === 0 && sum.outgoing === 0)) {
    return (
      <EmptyState
        icon={<ChartColumn className="size-6" />}
        title="No cash flow yet"
        description="Your salary credits and split allocations will appear here once your first salary arrives."
      />
    )
  }

  // Above the line: money moved to wallets. Below: money sent to beneficiaries
  // (or everything allocated out, when the API gives no breakdown).
  const up = (b: CashFlowBucket) => (data.hasBreakdown ? b.wallets : 0)
  const down = (b: CashFlowBucket) => (data.hasBreakdown ? b.beneficiaries : b.outgoing)
  const maxIn = Math.max(...data.buckets.map(up), 0)
  const maxOut = Math.max(...data.buckets.map(down), 0)
  const total = maxIn + maxOut || 1
  const topShare = (maxIn / total) * 100
  const summary = `Income ${formatNaira(sum.income)}, sent to wallets and beneficiaries ${formatNaira(sum.outgoing)}, across ${data.buckets.length} ${data.granularity === 'daily' ? 'days' : 'months'}.`

  return (
    <div className={cn('flex flex-col gap-4', updating && 'opacity-60')} aria-busy={updating || undefined}>
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={onToggleTable} aria-expanded={showTable} aria-controls={`${chartId}-table`} leftIcon={showTable ? <ChartColumn className="size-4" aria-hidden="true" /> : <Table2 className="size-4" aria-hidden="true" />}>
          {showTable ? 'Show chart' : 'Show as table'}
        </Button>
      </div>

      <p className="sr-only">{summary}</p>

      {showTable ? (
        <div id={`${chartId}-table`} className="overflow-x-auto rounded-card border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Cash flow by {data.granularity === 'daily' ? 'day' : 'month'}</caption>
            <thead className="bg-subtle text-xs text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Period</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Salary in</th>
                {data.hasBreakdown && <th scope="col" className="px-4 py-2.5 text-right font-medium">To wallets</th>}
                {data.hasBreakdown && <th scope="col" className="px-4 py-2.5 text-right font-medium">To beneficiaries</th>}
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Total out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.buckets.map((b) => (
                <tr key={b.period}>
                  <th scope="row" className="px-4 py-2.5 font-normal text-ink">{b.label}</th>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatNaira(b.income)}</td>
                  {data.hasBreakdown && <td className="px-4 py-2.5 text-right tabular-nums">{formatNaira(b.wallets)}</td>}
                  {data.hasBreakdown && <td className="px-4 py-2.5 text-right tabular-nums">{formatNaira(b.beneficiaries)}</td>}
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatNaira(b.outgoing)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex gap-2">
          <div className="relative h-72 w-14 shrink-0 text-right text-xs text-subtle-ink" aria-hidden="true">
            {maxIn > 0 && <span className="absolute right-0 top-0">{short(maxIn)}</span>}
            <span className="absolute right-0 -translate-y-1/2" style={{ top: `${topShare}%` }}>₦0</span>
            {maxOut > 0 && <span className="absolute bottom-0 right-0">−{short(maxOut)}</span>}
          </div>
          <div className="min-w-0 flex-1 overflow-x-auto">
            <ul
              aria-label={`Cash flow chart. ${summary} Use Tab to hear each period.`}
              className="relative flex h-72 min-w-full items-stretch gap-1 border-b border-border sm:gap-2"
              style={{ minWidth: `${data.buckets.length * (data.granularity === 'daily' ? 1.25 : 1.75)}rem` }}
            >
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border-strong" style={{ top: `${topShare}%` }} />
              {data.buckets.map((b, i) => (
                <Bar
                  key={b.period}
                  bucket={b}
                  maxTotal={total}
                  topShare={topShare}
                  breakdown={data.hasBreakdown}
                  align={i < 2 ? 'start' : i > data.buckets.length - 3 ? 'end' : 'center'}
                />
              ))}
            </ul>
            <div aria-hidden="true" className="mt-2 flex gap-1 text-center text-[11px] text-subtle-ink sm:gap-2" style={{ minWidth: `${data.buckets.length * (data.granularity === 'daily' ? 1.25 : 1.75)}rem` }}>
              {data.buckets.map((b, i) => (
                <span key={b.period} className="flex-1 truncate">
                  {data.granularity === 'daily' && i % 5 !== 0 && i !== data.buckets.length - 1 ? '' : (
                    <>
                      <span className="sm:hidden">{b.label.replace(/ 20\d\d$/, '')}</span>
                      <span className="hidden sm:inline">{b.label.replace(/ 20(\d\d)$/, " '$1")}</span>
                    </>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Bar({ bucket, maxTotal, topShare, breakdown, align }: { bucket: CashFlowBucket; maxTotal: number; topShare: number; breakdown: boolean; align: 'start' | 'center' | 'end' }) {
  const pct = (kobo: number) => `${(kobo / maxTotal) * 100}%`
  const label = breakdown
    ? `${bucket.label}: salary in ${formatNaira(bucket.income)}, to wallets ${formatNaira(bucket.wallets)}, to beneficiaries ${formatNaira(bucket.beneficiaries)}.`
    : `${bucket.label}: salary in ${formatNaira(bucket.income)}, allocated out ${formatNaira(bucket.outgoing)}.`
  return (
    <li className="group relative flex-1">
      <button
        type="button"
        aria-label={label}
        className="absolute inset-0 rounded-sm"
      >
        {breakdown && (
          <span
            aria-hidden="true"
            className="absolute inset-x-[12%] rounded-t-xl border-t-2 border-brand bg-gradient-to-b from-brand/25 to-brand/0 group-hover:from-brand group-hover:to-brand group-focus-within:from-brand group-focus-within:to-brand"
            style={{ bottom: `${100 - topShare}%`, height: pct(bucket.wallets) }}
          />
        )}
        <span
          aria-hidden="true"
          className="absolute inset-x-[12%] rounded-b-xl border-b-2 border-ink bg-gradient-to-t from-ink/15 to-ink/0 group-hover:from-ink group-hover:to-ink group-focus-within:from-ink group-focus-within:to-ink"
          style={{ top: `${topShare}%`, height: pct(breakdown ? bucket.beneficiaries : bucket.outgoing) }}
        />
      </button>
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute top-1 z-10 hidden w-52 rounded-control border border-border bg-surface px-3 py-2 text-xs text-ink shadow-lg group-focus-within:block group-hover:block',
          align === 'start' ? 'left-0' : align === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2',
        )}
      >
        <span className="block text-muted">{bucket.label}</span>
        <span className="mt-1 block">Salary in: {formatNaira(bucket.income)}</span>
        {breakdown ? (
          <>
            <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />To wallets: {formatNaira(bucket.wallets)}</span>
            <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-ink" aria-hidden="true" />To beneficiaries: {formatNaira(bucket.beneficiaries)}</span>
          </>
        ) : (
          <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-ink" aria-hidden="true" />Allocated out: {formatNaira(bucket.outgoing)}</span>
        )}
      </span>
    </li>
  )
}
