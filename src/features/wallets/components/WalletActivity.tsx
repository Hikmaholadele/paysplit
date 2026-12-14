import { ChevronRight, Receipt } from 'lucide-react'
import { useCallback, useId, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ActivityPanel } from '../../../components/ui/ActivityPanel'
import { showingText } from '../../../utils/showing'
import { StatusBadge } from '../../../components/ui/Badge'
import { DataTable, type Column } from '../../../components/ui/DataTable'
import { SignedAmount } from '../../../components/ui/Direction'
import { Pagination } from '../../../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { Tabs } from '../../../components/ui/Tabs'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { useResource } from '../../../hooks/useResource'
import { formatTableDateTime } from '../../dashboard/dates'
import { humanise } from '../../dashboard/format'
import { CategoryPill, TxKindIcon } from '../../transactions/components/TxDestination'
import { detailLinkState, transactionPath } from '../../transactions/links'
import { PAGE_SIZE } from '../api'
import type { Page, WalletTransaction } from '../types'

export interface ActivityFilter<F extends string> {
  value: F
  label: string
}

interface Props<F extends string> {
  title: string
  filters: ActivityFilter<F>[]
  /** Loads one page for a filter and search term. */
  load: (page: number, filter: F, search: string) => Promise<Page<WalletTransaction>>
  /** Show the wallet name as the destination (activity across all wallets). */
  showWallet?: boolean
  emptyText: string
  backLabel?: string
}

/**
 * Paged wallet activity in the Web Design table panel ("All Wallet Activity",
 * "Wallet Transaction History"): search, filter tabs, table, count and pager.
 * Money in = allocated to a wallet; money out = moved back to salary.
 */
export function WalletActivity<F extends string>({ title, filters, load, showWallet, emptyText, backLabel = 'Back to wallet' }: Props<F>) {
  const headingId = useId()
  const [filter, setFilter] = useState<F>(filters[0].value)
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const search = useDebouncedValue(query.trim(), 350)
  const [lastSearch, setLastSearch] = useState(search)
  if (lastSearch !== search) {
    setLastSearch(search)
    setPage(1)
  }
  const loader = useCallback(() => load(page, filter, search), [load, page, filter, search])
  const { data, error, loading, reload } = useResource(loader)
  const location = useLocation()
  const linkState = detailLinkState(location, backLabel)

  const name = (tx: WalletTransaction) => (showWallet && tx.walletName && tx.direction === 'in' ? `${tx.walletName} Wallet` : tx.description)
  const opener = (tx: WalletTransaction) =>
    tx.detailId ? (
      <Link to={transactionPath(tx.detailId)} state={linkState} className="inline-flex size-9 items-center justify-center rounded-full text-ink hover:bg-subtle">
        <ChevronRight className="size-5" aria-hidden="true" />
        <span className="sr-only">View details of {name(tx)}</span>
      </Link>
    ) : null

  const columns: Column<WalletTransaction>[] = [
    { key: 'reference', header: 'Reference', render: (tx) => <span className="whitespace-nowrap">{tx.reference ?? '—'}</span> },
    {
      key: 'description',
      header: 'Destination',
      render: (tx) => (
        <span className="flex items-center gap-3">
          <TxKindIcon kind={tx.direction === 'out' ? 'salary' : 'wallet'} />
          <span className="min-w-0 truncate">{name(tx)}</span>
        </span>
      ),
    },
    { key: 'category', header: 'Category', render: (tx) => (tx.category ? <CategoryPill>{tx.category}</CategoryPill> : tx.type ? <CategoryPill>{humanise(tx.type)}</CategoryPill> : '—') },
    { key: 'date', header: 'Date', render: (tx) => <span className="whitespace-nowrap">{tx.date ? formatTableDateTime(tx.date) : '—'}</span> },
    { key: 'status', header: 'Status', render: (tx) => (tx.status ? <StatusBadge status={tx.status} /> : '—') },
    { key: 'amount', header: 'Amount', render: (tx) => <SignedAmount amount={tx.amount} direction={tx.direction} /> },
    { key: 'open', header: 'Details', hideHeader: true, align: 'right', render: opener },
  ]

  const filtered = search !== '' || filter !== filters[0].value

  return (
    <ActivityPanel
      id={headingId}
      title={title}
      search={{ value: query, onChange: setQuery, label: `Search ${title.toLowerCase()}` }}
      filters={
        <Tabs
          items={filters}
          value={filter}
          onChange={(next) => {
            setFilter(next)
            setPage(1)
          }}
          label={`Filter ${title.toLowerCase()}`}
          className="bg-surface"
        />
      }
      summary={data ? showingText(data.items.length, data.total, 'activity entries') : ''}
      pagination={data && data.items.length > 0 ? <Pagination label={`${title} pages`} page={page} hasNext={data.hasNext} total={data.total} pageSize={PAGE_SIZE} loading={loading} onChange={setPage} /> : null}
      busy={loading && !!data}
      headingLevel="h2"
    >
      {loading && !data ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4" role="status" aria-label={`Loading ${title.toLowerCase()}`}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : error && !data ? (
        <div className="rounded-2xl border border-border bg-surface">
          <ErrorState className="py-6" title="Activity could not be loaded" description="Please try again." onRetry={reload} />
        </div>
      ) : data && data.items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface">
          <EmptyState className="py-6" icon={<Receipt className="size-6" />} title={filtered ? 'Nothing matches' : 'No activity yet'} description={filtered ? 'Try another search or filter.' : emptyText} />
        </div>
      ) : data ? (
        <div className="flex flex-col gap-2">
          {error && <p role="alert" className="px-2 text-sm text-danger">This page could not be loaded. Showing the previous results.</p>}
          <DataTable
            caption={title}
            columns={columns}
            rows={data.items}
            getRowKey={(tx) => tx.id}
            renderMobileRow={(tx) => {
              const body = (
                <>
                  <TxKindIcon kind={tx.direction === 'out' ? 'salary' : 'wallet'} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-ink">{name(tx)}</p>
                    <p className="truncate text-xs text-muted">{[tx.category ?? (tx.type ? humanise(tx.type) : null), tx.date ? formatTableDateTime(tx.date) : null].filter(Boolean).join(' · ')}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <SignedAmount amount={tx.amount} direction={tx.direction} />
                    {tx.status && <StatusBadge status={tx.status} />}
                  </div>
                </>
              )
              return tx.detailId ? (
                <Link to={transactionPath(tx.detailId)} state={linkState} className="-m-1 flex items-center gap-3 rounded-control p-1 hover:bg-subtle">
                  {body}
                </Link>
              ) : (
                <div className="flex items-center gap-3">{body}</div>
              )
            }}
          />
        </div>
      ) : null}
    </ActivityPanel>
  )
}
