import { ArrowDownLeft, ArrowUpRight, Receipt } from 'lucide-react'
import { Link } from 'react-router'
import { Amount } from '../../../components/ui/Amount'
import { StatusBadge } from '../../../components/ui/Badge'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Section } from '../../../components/ui/Card'
import { DataTable, type Column } from '../../../components/ui/DataTable'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import type { ApiError } from '../../../types/api'
import { cn } from '../../../utils/cn'
import { formatDateTime } from '../dates'
import { humanise } from '../format'
import type { Transaction } from '../types'

interface Props {
  transactions: Transaction[] | undefined
  loading: boolean
  error: ApiError | null
  onRetry: () => void
}

function DirectionIcon({ tx }: { tx: Transaction }) {
  const incoming = tx.direction === 'in'
  return (
    <span
      className={cn('grid size-9 place-items-center rounded-full', incoming ? 'bg-success-soft text-positive' : 'bg-danger-soft text-coral')}
      aria-hidden="true"
    >
      {incoming ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
    </span>
  )
}

function directionText(tx: Transaction): string {
  return tx.direction === 'in' ? 'Money in' : tx.direction === 'out' ? 'Money out' : 'Unknown'
}

const columns: Column<Transaction>[] = [
  {
    key: 'description',
    header: 'Description',
    render: (tx) => (
      <span className="flex items-center gap-3">
        <DirectionIcon tx={tx} />
        <span className="min-w-0">
          <span className="block truncate font-medium">{tx.description}</span>
          <span className="block text-xs text-muted">{directionText(tx)}</span>
        </span>
      </span>
    ),
  },
  { key: 'type', header: 'Type', render: (tx) => (tx.type ? humanise(tx.type) : '—') },
  { key: 'date', header: 'Date', render: (tx) => (tx.date ? formatDateTime(tx.date) : '—') },
  { key: 'status', header: 'Status', render: (tx) => (tx.status ? <StatusBadge status={tx.status} /> : '—') },
  { key: 'amount', header: 'Amount', align: 'right', render: (tx) => <Amount kobo={tx.signedAmount} signed /> },
]

/** The five latest transactions (GET /transactions?limit=5). Full history is Task 10. */
export function RecentActivity({ transactions, loading, error, onRetry }: Props) {
  return (
    <Section
      title="Recent activity and splits"
      actions={
        <Link to="/transactions" className={buttonClasses({ variant: 'link', size: 'sm' })}>
          View full history
        </Link>
      }
    >
      {loading && !transactions ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Loading recent activity">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : error && !transactions ? (
        <ErrorState className="py-6" title="Recent activity unavailable" description="We could not load your transactions right now." onRetry={onRetry} />
      ) : !transactions || transactions.length === 0 ? (
        <EmptyState
          className="py-6"
          icon={<Receipt className="size-6" />}
          title="No activity yet"
          description="Salary credits, wallet allocations and beneficiary transfers will appear here."
        />
      ) : (
        <DataTable
          caption="Recent transactions"
          columns={columns}
          rows={transactions}
          getRowKey={(tx) => tx.id}
          renderMobileRow={(tx) => (
            <div className="flex items-center gap-3">
              <DirectionIcon tx={tx} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">{tx.description}</p>
                <p className="truncate text-xs text-muted">
                  {[tx.type ? humanise(tx.type) : null, tx.date ? formatDateTime(tx.date) : null].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Amount kobo={tx.signedAmount} signed />
                {tx.status && <StatusBadge status={tx.status} />}
              </div>
            </div>
          )}
        />
      )}
    </Section>
  )
}
