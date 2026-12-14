import { ChevronRight, Receipt, Search } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { Tabs } from '../../../components/ui/Tabs'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { useResource } from '../../../hooks/useResource'
import { cn } from '../../../utils/cn'
import { transactionsApi } from '../../transactions/api'
import { TransactionTable } from '../../transactions/components/TransactionTable'
import { EMPTY_FILTERS, type TxType } from '../../transactions/types'

const LIMIT = 5
const TABS: Array<{ value: Extract<TxType, 'all' | 'wallet' | 'beneficiary'>; label: string }> = [
  { value: 'all', label: 'All Transactions' },
  { value: 'wallet', label: 'Wallets' },
  { value: 'beneficiary', label: 'Beneficiaries' },
]

/**
 * "Recent Activity & Splits" from the Figma dashboard: the five latest
 * transactions (GET /transactions?limit=5) with the documented search and
 * type filters, and a link to the full ledger.
 */
export function RecentActivity() {
  const [type, setType] = useState<(typeof TABS)[number]['value']>('all')
  const [query, setQuery] = useState('')
  const search = useDebouncedValue(query.trim(), 350)
  const load = useCallback(() => transactionsApi.list({ ...EMPTY_FILTERS, type, search }, 1, LIMIT), [type, search])
  const { data, error, loading, reload } = useResource(load)
  const filtered = type !== 'all' || search !== ''
  const rows = data?.items

  return (
    <section aria-labelledby="recent-activity-title" className="flex flex-col rounded-3xl border border-border bg-canvas p-2">
      <div className="flex flex-col gap-3 px-4 pt-2 pb-3 lg:flex-row lg:items-center lg:justify-between">
        <h2 id="recent-activity-title" className="text-lg text-ink">
          Recent Activity &amp; Splits
        </h2>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="relative block">
            <span className="sr-only">Search recent activity</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle-ink" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value.slice(0, 100))}
              placeholder="Search"
              className="h-10 w-full rounded-control border border-border bg-surface pr-3 pl-9 text-sm text-ink placeholder:text-subtle-ink sm:w-40"
            />
          </label>
          <Tabs items={TABS} value={type} onChange={setType} label="Filter recent activity" controls="recent-activity-panel" className="bg-surface" />
        </div>
      </div>

      <div id="recent-activity-panel" className={cn('rounded-2xl border border-border bg-surface', loading && rows && 'opacity-60')} aria-busy={loading || undefined}>
        {loading && !rows ? (
          <div className="flex flex-col gap-3 p-4" role="status" aria-label="Loading recent activity">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : error && !rows ? (
          <ErrorState className="py-6" title="Recent activity unavailable" description="We could not load your transactions right now." onRetry={reload} />
        ) : !rows || rows.length === 0 ? (
          <EmptyState
            className="py-8"
            icon={<Receipt className="size-6" />}
            title={filtered ? 'Nothing matches' : 'No activity yet'}
            description={filtered ? 'Try another search or filter.' : 'Activities will be displayed here.'}
          />
        ) : (
          <TransactionTable caption="Recent transactions" rows={rows} backLabel="Back to dashboard" variant="dashboard" />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2 text-sm">
        <p className="text-muted" aria-live="polite">
          {rows && rows.length > 0 ? (data?.total != null ? `Showing ${rows.length} of ${data.total} activity entries` : `Showing ${rows.length} activity entries`) : ''}
        </p>
        <Link to="/transactions" className="flex items-center gap-1 font-medium text-primary hover:underline">
          View Full Ledger <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}
