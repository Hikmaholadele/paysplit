import { ChevronRight, Receipt } from 'lucide-react'
import { useCallback, useId, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ActivityPanel } from '../../../components/ui/ActivityPanel'
import { StatusBadge } from '../../../components/ui/Badge'
import { DataTable, type Column } from '../../../components/ui/DataTable'
import { SignedAmount } from '../../../components/ui/Direction'
import { Pagination } from '../../../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { useResource } from '../../../hooks/useResource'
import { showingText } from '../../../utils/showing'
import { formatTableDateTime } from '../../dashboard/dates'
import { humanise } from '../../dashboard/format'
import { CategoryPill, TxKindIcon } from '../../transactions/components/TxDestination'
import { detailLinkState, transactionPath } from '../../transactions/links'
import { BENEFICIARY_PAGE_SIZE, beneficiariesApi } from '../api'
import type { BeneficiaryTransaction } from '../types'

/** Web Design "Transfer History" (GET /beneficiaries/{id}/transactions) with search and paging. */
export function BeneficiaryTransactions({ beneficiaryId, category }: { beneficiaryId: string; category?: string | null }) {
  const headingId = useId()
  const [query, setQuery] = useState('')
  const search = useDebouncedValue(query.trim(), 350)
  const [page, setPage] = useState(1)
  const [lastSearch, setLastSearch] = useState(search)
  if (lastSearch !== search) {
    setLastSearch(search)
    setPage(1)
  }
  const loader = useCallback(() => beneficiariesApi.transactions(beneficiaryId, page, search), [beneficiaryId, page, search])
  const { data, error, loading, reload } = useResource(loader)
  const location = useLocation()
  const linkState = detailLinkState(location, 'Back to beneficiary')

  const opener = (tx: BeneficiaryTransaction) =>
    tx.detailId ? (
      <Link to={transactionPath(tx.detailId)} state={linkState} className="inline-flex size-9 items-center justify-center rounded-full text-ink hover:bg-subtle">
        <ChevronRight className="size-5" aria-hidden="true" />
        <span className="sr-only">View details of {tx.description}</span>
      </Link>
    ) : null

  const columns: Column<BeneficiaryTransaction>[] = [
    { key: 'reference', header: 'Reference', render: (tx) => <span className="whitespace-nowrap">{tx.reference ?? '—'}</span> },
    {
      key: 'description',
      header: 'Destination',
      render: (tx) => (
        <span className="flex items-center gap-3">
          <TxKindIcon kind={tx.direction === 'in' ? 'salary' : 'beneficiary'} />
          <span className="min-w-0 truncate">{tx.description}</span>
        </span>
      ),
    },
    { key: 'category', header: 'Category', render: (tx) => (category ? <CategoryPill>{category}</CategoryPill> : tx.type ? <CategoryPill>{humanise(tx.type)}</CategoryPill> : '—') },
    { key: 'date', header: 'Date', render: (tx) => <span className="whitespace-nowrap">{tx.date ? formatTableDateTime(tx.date) : '—'}</span> },
    { key: 'status', header: 'Status', render: (tx) => (tx.status ? <StatusBadge status={tx.status} /> : '—') },
    { key: 'amount', header: 'Amount', render: (tx) => <SignedAmount amount={tx.amount} direction={tx.direction} /> },
    { key: 'open', header: 'Details', hideHeader: true, align: 'right', render: opener },
  ]

  return (
    <ActivityPanel
      id={headingId}
      title="Transfer History"
      search={{ value: query, onChange: setQuery, label: 'Search transfers by reference or narration' }}
      summary={data ? showingText(data.items.length, data.total, 'transfers') : ''}
      pagination={data && data.items.length > 0 ? <Pagination label="Transfer history pages" page={page} hasNext={data.hasNext} total={data.total} pageSize={BENEFICIARY_PAGE_SIZE} loading={loading} onChange={setPage} /> : null}
      busy={loading && !!data}
      className="h-full"
    >
      {loading && !data ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4" role="status" aria-label="Loading transfer history">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : error && !data ? (
        <div className="rounded-2xl border border-border bg-surface">
          <ErrorState className="py-6" title="Transfer history could not be loaded" description="Please try again." onRetry={reload} />
        </div>
      ) : data && data.items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface">
          <EmptyState
            className="py-6"
            icon={<Receipt className="size-6" />}
            title={search ? 'No transfer matches' : 'No transfers yet'}
            description={search ? `Nothing matches "${search}".` : 'Transfers to this beneficiary will appear here after your salary is split.'}
          />
        </div>
      ) : data ? (
        <div className="flex flex-col gap-2">
          {error && (
            <p role="alert" className="px-2 text-sm text-danger">
              This page could not be loaded. Showing the previous results.
            </p>
          )}
          <DataTable
            caption="Transfer history"
            columns={columns}
            rows={data.items}
            getRowKey={(tx) => tx.id}
            renderMobileRow={(tx) => {
              const body = (
                <>
                  <TxKindIcon kind={tx.direction === 'in' ? 'salary' : 'beneficiary'} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-ink">{tx.description}</p>
                    <p className="truncate text-xs text-muted">{[tx.reference, tx.date ? formatTableDateTime(tx.date) : null].filter(Boolean).join(' · ')}</p>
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
