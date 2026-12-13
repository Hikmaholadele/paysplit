import { ChevronRight } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { Amount } from '../../../components/ui/Amount'
import { StatusBadge } from '../../../components/ui/Badge'
import { DataTable, type Column } from '../../../components/ui/DataTable'
import { DirectionIcon } from '../../../components/ui/Direction'
import { formatDateTime } from '../../dashboard/dates'
import { humanise } from '../../dashboard/format'
import type { Transaction } from '../types'
import { detailLinkState, directionText, transactionPath } from '../links'


interface Props {
  caption: string
  rows: Transaction[]
  /** Text for the "back" link on the detail page. */
  backLabel: string
}

/** Transactions from GET /transactions, each opening GET /transactions/{id} when the API gave an id. */
export function TransactionTable({ caption, rows, backLabel }: Props) {
  const location = useLocation()
  const state = detailLinkState(location, backLabel)

  const columns: Column<Transaction>[] = [
    {
      key: 'description',
      header: 'Description',
      render: (tx) => (
        <span className="flex items-center gap-3">
          <DirectionIcon direction={tx.direction} />
          <span className="min-w-0">
            {tx.detailId ? (
              <Link to={transactionPath(tx.detailId)} state={state} className="block truncate font-medium text-ink hover:text-primary hover:underline">
                {tx.description}
              </Link>
            ) : (
              <span className="block truncate font-medium">{tx.description}</span>
            )}
            <span className="block text-xs text-muted">
              {directionText(tx.direction)}
              {tx.reference ? ` · ${tx.reference}` : ''}
            </span>
          </span>
        </span>
      ),
    },
    { key: 'type', header: 'Type', render: (tx) => (tx.type ? humanise(tx.type) : '—') },
    { key: 'category', header: 'Category', render: (tx) => tx.category ?? '—' },
    { key: 'date', header: 'Date and time', render: (tx) => (tx.date ? formatDateTime(tx.date) : '—') },
    { key: 'status', header: 'Status', render: (tx) => (tx.status ? <StatusBadge status={tx.status} /> : '—') },
    { key: 'amount', header: 'Amount', align: 'right', render: (tx) => <Amount kobo={tx.signedAmount} signed /> },
    {
      key: 'open',
      header: 'Details',
      hideHeader: true,
      align: 'right',
      render: (tx) =>
        tx.detailId ? (
          <Link to={transactionPath(tx.detailId)} state={state} className="inline-flex size-9 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-ink">
            <ChevronRight className="size-5" aria-hidden="true" />
            <span className="sr-only">View details of {tx.description}</span>
          </Link>
        ) : null,
    },
  ]

  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={rows}
      getRowKey={(tx) => tx.id}
      renderMobileRow={(tx) => {
        const body = (
          <>
            <DirectionIcon direction={tx.direction} />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 font-medium break-words text-ink">{tx.description}</p>
              <p className="truncate text-xs text-muted">{[tx.type ? humanise(tx.type) : null, tx.date ? formatDateTime(tx.date) : null].filter(Boolean).join(' · ')}</p>
              {tx.reference && <p className="truncate text-xs text-muted">{tx.reference}</p>}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <Amount kobo={tx.signedAmount} signed />
              {tx.status && <StatusBadge status={tx.status} />}
            </div>
          </>
        )
        return tx.detailId ? (
          <Link to={transactionPath(tx.detailId)} state={state} className="-m-1 flex items-center gap-3 rounded-control p-1 hover:bg-subtle">
            {body}
          </Link>
        ) : (
          <div className="flex items-center gap-3">{body}</div>
        )
      }}
    />
  )
}
