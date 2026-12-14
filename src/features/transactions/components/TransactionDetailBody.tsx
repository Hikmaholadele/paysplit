import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Amount } from '../../../components/ui/Amount'
import { StatusBadge } from '../../../components/ui/Badge'
import { formatNaira } from '../../../utils/money'
import { formatDateTime } from '../../dashboard/dates'
import { humanise } from '../../dashboard/format'
import { directionText } from '../links'
import type { Party, TransactionDetail } from '../types'
import { txKind } from '../kind'

function partyText(party: Party): string {
  return [party.name, party.bank, party.account].filter(Boolean).join(' · ')
}

const linkCls = 'text-primary hover:underline print:text-ink print:no-underline'

/**
 * Transaction details from GET /transactions/{id}, laid out as the Web
 * Design "Transaction Details" panel: amount card, then Recipient /
 * Destination, Destination Type, Timestamp and Settlement Reference, then
 * any other fields the API returned. Nothing is shown that the API did not send.
 */
export function TransactionDetailBody({ tx, headingLevel: Heading = 'h2' }: { tx: TransactionDetail; headingLevel?: 'h1' | 'h2' }) {
  const kind = txKind(tx.type, tx.direction)
  const destinationName = tx.wallet?.name ?? tx.beneficiary?.name ?? tx.destination?.name ?? null
  const destinationNode = tx.wallet?.id ? (
    <Link to={`/destinations/wallets/${encodeURIComponent(tx.wallet.id)}`} className={linkCls}>
      {tx.wallet.name}
    </Link>
  ) : tx.beneficiary?.id ? (
    <Link to={`/destinations/beneficiaries/${encodeURIComponent(tx.beneficiary.id)}`} className={linkCls}>
      {tx.beneficiary.name}
    </Link>
  ) : (
    destinationName
  )
  const destinationType = tx.wallet ? 'Wallet' : tx.beneficiary ? 'Beneficiary' : kind === 'salary' ? 'Salary account' : tx.type ? humanise(tx.type) : null

  const rows: { label: string; value: ReactNode }[] = [
    { label: 'Recipient / Destination', value: destinationNode },
    { label: 'Destination Type', value: destinationType },
    { label: 'Timestamp', value: tx.date ? formatDateTime(tx.date) : null },
    { label: 'Settlement Reference', value: tx.reference ? `Ref: ${tx.reference}` : null },
    { label: 'Description', value: tx.description !== destinationName ? tx.description : null },
    { label: 'Narration', value: tx.narration && tx.narration !== tx.description ? tx.narration : null },
    { label: 'Direction', value: tx.direction !== 'unknown' ? directionText(tx.direction) : null },
    { label: 'Completed', value: tx.completedAt ? formatDateTime(tx.completedAt) : null },
    { label: 'Category', value: tx.category },
    { label: 'From', value: tx.source ? partyText(tx.source) : null },
    { label: 'To', value: tx.destination && (tx.destination.bank || tx.destination.account) ? partyText(tx.destination) : null },
    { label: 'Split rule', value: tx.ruleName },
    { label: 'Fee', value: tx.fee !== null ? formatNaira(tx.fee) : null },
    { label: 'Currency', value: tx.currency },
    { label: 'Reason', value: tx.failureReason },
    ...tx.extra.map((field) => ({ label: field.label, value: field.value })),
  ].filter((row) => row.value !== null && row.value !== '')

  const amountLabel = tx.direction === 'in' ? 'Total Amount Received' : 'Total Disbursed Amount'

  return (
    <div className="flex flex-col rounded-2xl border border-border bg-surface">
      <div className="flex flex-col items-center gap-2 border-b border-border px-5 py-6 text-center">
        <Heading className="text-sm text-muted">{amountLabel}</Heading>
        {tx.signedAmount !== null ? (
          <p className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            <Amount kobo={Math.abs(tx.signedAmount)} />
          </p>
        ) : (
          <p className="text-subtle-ink">Amount not available</p>
        )}
        {tx.status && <StatusBadge status={tx.status} />}
      </div>
      <dl className="flex flex-col gap-1 px-5 py-4 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:justify-between sm:gap-6">
            <dt className="text-muted">{row.label}</dt>
            <dd className="font-medium break-words text-ink sm:text-right">{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-border px-5 py-3 text-xs text-subtle-ink">Amounts are in Nigerian naira. Times are in Lagos time (WAT).</p>
    </div>
  )
}
