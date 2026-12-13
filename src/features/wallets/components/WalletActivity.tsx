import { ArrowDownLeft, ArrowUpRight, Receipt } from 'lucide-react'
import { useCallback, useState } from 'react'
import { StatusBadge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Section } from '../../../components/ui/Card'
import { DataTable, type Column } from '../../../components/ui/DataTable'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { Tabs } from '../../../components/ui/Tabs'
import { useResource } from '../../../hooks/useResource'
import { cn } from '../../../utils/cn'
import { formatNaira } from '../../../utils/money'
import { formatDateTime } from '../../dashboard/dates'
import { humanise } from '../../dashboard/format'
import { PAGE_SIZE } from '../api'
import type { Page, WalletTransaction } from '../types'

export interface ActivityFilter<F extends string> {
  value: F
  label: string
}

interface Props<F extends string> {
  title: string
  description?: string
  filters: ActivityFilter<F>[]
  /** Loads one page for a filter. */
  load: (page: number, filter: F) => Promise<Page<WalletTransaction>>
  /** Show the wallet name column (for activity across all wallets). */
  showWallet?: boolean
  emptyText: string
}

function directionLabel(tx: WalletTransaction): string {
  return tx.direction === 'in' ? 'Money in' : tx.direction === 'out' ? 'Money out' : 'Not specified'
}

function SignedAmount({ tx }: { tx: WalletTransaction }) {
  if (tx.direction === 'unknown') return <span className="whitespace-nowrap tabular-nums">{formatNaira(tx.amount)}</span>
  const incoming = tx.direction === 'in'
  return (
    <span className={cn('whitespace-nowrap font-medium tabular-nums', incoming ? 'text-positive' : 'text-coral')}>
      <span aria-hidden="true">{incoming ? '+' : '−'}</span>
      <span className="sr-only">{incoming ? 'Money in ' : 'Money out '}</span>
      {formatNaira(tx.amount)}
    </span>
  )
}

function DirectionIcon({ tx }: { tx: WalletTransaction }) {
  const incoming = tx.direction === 'in'
  return (
    <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-full', incoming ? 'bg-success-soft text-positive' : 'bg-danger-soft text-coral')}>
      {incoming ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
    </span>
  )
}

/** Paged wallet activity with filter tabs. Money in = allocated to a wallet; money out = moved back to salary. */
export function WalletActivity<F extends string>({ title, description, filters, load, showWallet, emptyText }: Props<F>) {
  const [filter, setFilter] = useState<F>(filters[0].value)
  const [page, setPage] = useState(1)
  const loader = useCallback(() => load(page, filter), [load, page, filter])
  const { data, error, loading, reload } = useResource(loader)

  const columns: Column<WalletTransaction>[] = [
    {
      key: 'description',
      header: 'Description',
      render: (tx) => (
        <span className="flex items-center gap-3">
          <DirectionIcon tx={tx} />
          <span className="min-w-0">
            <span className="block truncate font-medium">{tx.description}</span>
            <span className="block text-xs text-muted">{directionLabel(tx)}</span>
          </span>
        </span>
      ),
    },
    ...(showWallet ? [{ key: 'wallet', header: 'Wallet', render: (tx: WalletTransaction) => tx.walletName ?? '—' }] : []),
    { key: 'type', header: 'Type', render: (tx) => (tx.type ? humanise(tx.type) : '—') },
    { key: 'date', header: 'Date', render: (tx) => (tx.date ? formatDateTime(tx.date) : '—') },
    { key: 'status', header: 'Status', render: (tx) => (tx.status ? <StatusBadge status={tx.status} /> : '—') },
    { key: 'amount', header: 'Amount', align: 'right', render: (tx) => <SignedAmount tx={tx} /> },
  ]

  return (
    <Section
      title={title}
      description={description}
      actions={
        <Tabs
          items={filters}
          value={filter}
          onChange={(next) => {
            setFilter(next)
            setPage(1)
          }}
          label={`Filter ${title.toLowerCase()}`}
        />
      }
    >
      {loading && !data ? (
        <div className="flex flex-col gap-3" role="status" aria-label={`Loading ${title.toLowerCase()}`}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : error && !data ? (
        <ErrorState className="py-6" title="Activity could not be loaded" description="Please try again." onRetry={reload} />
      ) : data && data.items.length === 0 ? (
        <EmptyState className="py-6" icon={<Receipt className="size-6" />} title="No activity yet" description={emptyText} />
      ) : data ? (
        <div className={cn('flex flex-col gap-4', loading && 'opacity-60')} aria-busy={loading || undefined}>
          {error && <p role="alert" className="text-sm text-danger">This page could not be loaded. Showing the previous results.</p>}
          <DataTable
            caption={title}
            columns={columns}
            rows={data.items}
            getRowKey={(tx) => tx.id}
            renderMobileRow={(tx) => (
              <div className="flex items-center gap-3">
                <DirectionIcon tx={tx} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">{tx.description}</p>
                  <p className="truncate text-xs text-muted">
                    {[showWallet ? tx.walletName : null, tx.type ? humanise(tx.type) : null, tx.date ? formatDateTime(tx.date) : null].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <SignedAmount tx={tx} />
                  {tx.status && <StatusBadge status={tx.status} />}
                </div>
              </div>
            )}
          />
          {(page > 1 || data.hasNext) && (
            <nav aria-label={`${title} pages`} className="flex items-center justify-between gap-3 text-sm">
              <Button variant="secondary" size="sm" disabled={page === 1 || loading} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <span className="text-muted" aria-live="polite">
                Page {page}
                {data.total !== null ? ` of ${Math.max(1, Math.ceil(data.total / PAGE_SIZE))}` : ''}
              </span>
              <Button variant="secondary" size="sm" disabled={!data.hasNext || loading} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </nav>
          )}
        </div>
      ) : null}
    </Section>
  )
}
