import { ChevronRight } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { Amount } from '../../../components/ui/Amount'
import { StatusBadge } from '../../../components/ui/Badge'
import { DataTable, type Column } from '../../../components/ui/DataTable'
import { formatTableDateTime } from '../../dashboard/dates'
import { humanise } from '../../dashboard/format'
import type { Transaction } from '../types'
import { detailLinkState, transactionPath } from '../links'
import { CategoryPill, TxKindIcon } from './TxDestination'
import { txKind } from '../kind'

interface Props {
  caption: string
  rows: Transaction[]
  /** Text for the "back" link on the detail page. */
  backLabel: string
  /** "dashboard" leaves out the Reference column and titles the name "Destination / Rule". */
  variant?: 'full' | 'dashboard'
  /** When given, the row's arrow opens the details panel instead of the receipt page. */
  onOpen?: (tx: Transaction) => void
}

/**
 * Transactions from GET /transactions in the Web Design table layout:
 * Reference, Destination, Category, Date, Status, Amount and an arrow to the details.
 */
export function TransactionTable({ caption, rows, backLabel, variant = 'full', onOpen }: Props) {
  const dashboard = variant === 'dashboard'
  const location = useLocation()
  const state = detailLinkState(location, backLabel)

  const opener = (tx: Transaction) => {
    if (!tx.detailId) return null
    const inner = (
      <>
        <ChevronRight className="size-5" aria-hidden="true" />
        <span className="sr-only">View details of {tx.description}</span>
      </>
    )
    const cls = 'inline-flex size-9 items-center justify-center rounded-full text-ink hover:bg-subtle'
    return onOpen ? (
      <button type="button" className={cls} onClick={() => onOpen(tx)}>
        {inner}
      </button>
    ) : (
      <Link to={transactionPath(tx.detailId)} state={state} className={cls}>
        {inner}
      </Link>
    )
  }

  const amount = (tx: Transaction) => (
    <Amount kobo={tx.signedAmount} signed outTone={txKind(tx.type, tx.direction) === 'wallet' ? 'primary' : 'coral'} />
  )

  const columns: Column<Transaction>[] = [
    ...(dashboard ? [] : [{ key: 'reference', header: 'Reference', render: (tx: Transaction) => <span className="whitespace-nowrap">{tx.reference ?? '—'}</span> }]),
    {
      key: 'description',
      header: dashboard ? 'Destination / Rule' : 'Destination',
      render: (tx) => (
        <span className="flex items-center gap-3">
          <TxKindIcon kind={txKind(tx.type, tx.direction)} />
          {tx.detailId ? (
            <Link to={transactionPath(tx.detailId)} state={state} className="min-w-0 truncate text-ink hover:text-primary hover:underline">
              {tx.description}
            </Link>
          ) : (
            <span className="min-w-0 truncate">{tx.description}</span>
          )}
        </span>
      ),
    },
    { key: 'category', header: 'Category', render: (tx) => (tx.category ? <CategoryPill>{tx.category}</CategoryPill> : tx.type ? <CategoryPill>{humanise(tx.type)}</CategoryPill> : '—') },
    { key: 'date', header: 'Date', render: (tx) => <span className="whitespace-nowrap">{tx.date ? formatTableDateTime(tx.date) : '—'}</span> },
    { key: 'status', header: 'Status', render: (tx) => (tx.status ? <StatusBadge status={tx.status} /> : '—') },
    { key: 'amount', header: 'Amount', render: amount },
    { key: 'open', header: 'Details', hideHeader: true, align: 'right', render: opener },
  ]

  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={rows}
      getRowKey={(tx) => tx.id}
      renderMobileRow={(tx) => {
        const kind = txKind(tx.type, tx.direction)
        const body = (
          <>
            <TxKindIcon kind={kind} size="md" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 break-words text-ink">{tx.description}</p>
              <p className="truncate text-xs text-muted">{[tx.category ?? (tx.type ? humanise(tx.type) : null), tx.date ? formatTableDateTime(tx.date) : null].filter(Boolean).join(' · ')}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              {amount(tx)}
              {tx.status && <StatusBadge status={tx.status} />}
            </div>
          </>
        )
        if (!tx.detailId) return <div className="flex items-center gap-3">{body}</div>
        return onOpen ? (
          <button type="button" onClick={() => onOpen(tx)} className="-m-1 flex w-full items-center gap-3 rounded-control p-1 text-left hover:bg-subtle">
            {body}
            <span className="sr-only">View details</span>
          </button>
        ) : (
          <Link to={transactionPath(tx.detailId)} state={state} className="-m-1 flex items-center gap-3 rounded-control p-1 hover:bg-subtle">
            {body}
          </Link>
        )
      }}
    />
  )
}
