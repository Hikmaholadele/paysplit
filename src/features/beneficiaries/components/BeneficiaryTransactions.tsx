import { Receipt, Search } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { StatusBadge } from '../../../components/ui/Badge'
import { Section } from '../../../components/ui/Card'
import { DirectionIcon, SignedAmount } from '../../../components/ui/Direction'
import { DataTable, type Column } from '../../../components/ui/DataTable'
import { Pagination } from '../../../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { useResource } from '../../../hooks/useResource'
import { cn } from '../../../utils/cn'
import { formatDateTime } from '../../dashboard/dates'
import { humanise } from '../../dashboard/format'
import { detailLinkState, transactionPath } from '../../transactions/links'
import { BENEFICIARY_PAGE_SIZE, beneficiariesApi } from '../api'
import type { BeneficiaryTransaction } from '../types'

function directionLabel(tx: BeneficiaryTransaction): string {
  return tx.direction === 'in' ? 'Money in' : tx.direction === 'out' ? 'Money out' : 'Not specified'
}

/** Transfer history for one beneficiary (GET /beneficiaries/{id}/transactions), with search and paging. */
export function BeneficiaryTransactions({ beneficiaryId }: { beneficiaryId: string }) {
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

  const columns: Column<BeneficiaryTransaction>[] = [
    {
      key: 'description',
      header: 'Description',
      render: (tx) => (
        <span className="flex items-center gap-3">
          <DirectionIcon direction={tx.direction} />
          <span className="min-w-0">
            {tx.detailId ? (
              <Link to={transactionPath(tx.detailId)} state={linkState} className="block truncate font-medium text-ink hover:text-primary hover:underline">
                {tx.description}
              </Link>
            ) : (
              <span className="block truncate font-medium">{tx.description}</span>
            )}
            <span className="block text-xs text-muted">{directionLabel(tx)}</span>
          </span>
        </span>
      ),
    },
    { key: 'type', header: 'Type', render: (tx) => (tx.type ? humanise(tx.type) : '—') },
    { key: 'date', header: 'Date', render: (tx) => (tx.date ? formatDateTime(tx.date) : '—') },
    { key: 'status', header: 'Status', render: (tx) => (tx.status ? <StatusBadge status={tx.status} /> : '—') },
    { key: 'amount', header: 'Amount', align: 'right', render: (tx) => <SignedAmount amount={tx.amount} direction={tx.direction} /> },
  ]

  return (
    <Section
      title="Transfer history"
      description="Money sent to this beneficiary from your salary splits."
      actions={
        <div className="sm:w-72">
          <TextInput
            label="Search transfers"
            hideLabel
            type="search"
            leading={<Search className="size-4" />}
            placeholder="Reference or narration"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      }
    >
      {loading && !data ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Loading transfer history">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : error && !data ? (
        <ErrorState className="py-6" title="Transfer history could not be loaded" description="Please try again." onRetry={reload} />
      ) : data && data.items.length === 0 ? (
        <EmptyState
          className="py-6"
          icon={<Receipt className="size-6" />}
          title={search ? 'No transfer matches' : 'No transfers yet'}
          description={search ? `Nothing matches "${search}".` : 'Transfers to this beneficiary will appear here after your salary is split.'}
        />
      ) : data ? (
        <div className={cn('flex flex-col gap-4', loading && 'opacity-60')} aria-busy={loading || undefined}>
          {error && (
            <p role="alert" className="text-sm text-danger">
              This page could not be loaded. Showing the previous results.
            </p>
          )}
          <DataTable
            caption="Transfer history"
            columns={columns}
            rows={data.items}
            getRowKey={(tx) => tx.id}
            renderMobileRow={(tx) => (
              <div className="flex items-center gap-3">
                <DirectionIcon direction={tx.direction} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">
                    {tx.detailId ? (
                      <Link to={transactionPath(tx.detailId)} state={linkState} className="hover:text-primary hover:underline">
                        {tx.description}
                      </Link>
                    ) : (
                      tx.description
                    )}
                  </p>
                  <p className="truncate text-xs text-muted">{[tx.type ? humanise(tx.type) : null, tx.date ? formatDateTime(tx.date) : null].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <SignedAmount amount={tx.amount} direction={tx.direction} />
                  {tx.status && <StatusBadge status={tx.status} />}
                </div>
              </div>
            )}
          />
          <Pagination label="Transfer history pages" page={page} hasNext={data.hasNext} total={data.total} pageSize={BENEFICIARY_PAGE_SIZE} loading={loading} onChange={setPage} />
        </div>
      ) : null}
    </Section>
  )
}
