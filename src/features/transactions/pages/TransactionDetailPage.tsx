import { ArrowLeft, Printer, Receipt } from 'lucide-react'
import { useCallback, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { Amount } from '../../../components/ui/Amount'
import { StatusBadge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Card } from '../../../components/ui/Card'
import { DirectionIcon } from '../../../components/ui/Direction'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { formatNaira } from '../../../utils/money'
import { formatDateTime } from '../../dashboard/dates'
import { humanise } from '../../dashboard/format'
import { transactionsApi } from '../api'
import { directionText, readDetailLinkState } from '../links'
import type { Party } from '../types'

function partyText(party: Party): string {
  return [party.name, party.bank, party.account].filter(Boolean).join(' · ')
}

/** Transaction details / receipt (GET /transactions/{id}). Shows only what the API returned. */
export function TransactionDetailPage() {
  const { id = '' } = useParams()
  const location = useLocation()
  const back = readDetailLinkState(location.state) ?? { backTo: '/transactions', backLabel: 'Back to transactions' }
  const load = useCallback(() => transactionsApi.get(id), [id])
  const { data: tx, error, loading, reload } = useResource(load)
  useDocumentTitle(tx ? `Transaction ${tx.reference ?? ''}`.trim() : 'Transaction')

  const backLink = (
    <Link to={back.backTo} className={buttonClasses({ variant: 'link', size: 'sm', className: 'self-start print:hidden' })}>
      <ArrowLeft className="size-4" aria-hidden="true" /> {back.backLabel}
    </Link>
  )

  if (loading && !tx) {
    return (
      <div className="flex flex-col gap-6" role="status" aria-label="Loading transaction">
        {backLink}
        <Skeleton className="h-96 rounded-card" />
      </div>
    )
  }
  if (!tx) {
    return (
      <div className="flex flex-col gap-6">
        {backLink}
        <Card>
          {error?.status === 404 ? (
            <EmptyState icon={<Receipt className="size-6" />} title="Transaction not found" description="It may not exist, or it may not belong to your account." />
          ) : (
            <ErrorState title="We could not load this transaction" description="Please try again." onRetry={reload} />
          )}
        </Card>
      </div>
    )
  }

  const rows: { label: string; value: ReactNode }[] = [
    { label: 'Reference', value: tx.reference },
    { label: 'Description', value: tx.description },
    { label: 'Narration', value: tx.narration && tx.narration !== tx.description ? tx.narration : null },
    { label: 'Type', value: tx.type ? humanise(tx.type) : null },
    { label: 'Direction', value: tx.direction !== 'unknown' ? directionText(tx.direction) : null },
    { label: 'Status', value: tx.status ? <StatusBadge status={tx.status} /> : null },
    { label: 'Date and time', value: tx.date ? formatDateTime(tx.date) : null },
    { label: 'Completed', value: tx.completedAt ? formatDateTime(tx.completedAt) : null },
    { label: 'Category', value: tx.category },
    { label: 'From', value: tx.source ? partyText(tx.source) : null },
    { label: 'To', value: tx.destination ? partyText(tx.destination) : null },
    {
      label: 'Wallet',
      value: tx.wallet ? (tx.wallet.id ? <Link to={`/destinations/wallets/${encodeURIComponent(tx.wallet.id)}`} className="text-primary hover:underline print:text-ink print:no-underline">{tx.wallet.name}</Link> : tx.wallet.name) : null,
    },
    {
      label: 'Beneficiary',
      value: tx.beneficiary ? (tx.beneficiary.id ? <Link to={`/destinations/beneficiaries/${encodeURIComponent(tx.beneficiary.id)}`} className="text-primary hover:underline print:text-ink print:no-underline">{tx.beneficiary.name}</Link> : tx.beneficiary.name) : null,
    },
    { label: 'Split rule', value: tx.ruleName },
    { label: 'Fee', value: tx.fee !== null ? formatNaira(tx.fee) : null },
    { label: 'Currency', value: tx.currency },
    { label: 'Reason', value: tx.failureReason },
    ...tx.extra.map((field) => ({ label: field.label, value: field.value })),
  ].filter((row) => row.value !== null && row.value !== '')

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        {backLink}
        <Button variant="secondary" size="sm" leftIcon={<Printer className="size-4" aria-hidden="true" />} onClick={() => window.print()}>
          Print receipt
        </Button>
      </div>

      <Card className="mx-auto flex w-full max-w-2xl flex-col gap-6 print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-col items-center gap-3 border-b border-border pb-6 text-center">
          <DirectionIcon direction={tx.direction} />
          <h1 className="text-lg font-medium text-ink">{tx.description}</h1>
          {tx.signedAmount !== null ? (
            <p className="text-3xl font-semibold tracking-tight">
              <Amount kobo={tx.signedAmount} signed={tx.direction !== 'unknown'} />
            </p>
          ) : (
            <p className="text-subtle-ink">Amount not available</p>
          )}
          {tx.status && <StatusBadge status={tx.status} />}
        </div>

        <dl className="divide-y divide-border text-sm">
          {rows.map((row) => (
            <div key={row.label} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:justify-between sm:gap-6">
              <dt className="text-muted">{row.label}</dt>
              <dd className="font-medium break-words text-ink sm:text-right">{row.value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-subtle-ink">Amounts are in Nigerian naira. Times are in Lagos time (WAT).</p>
      </Card>
    </div>
  )
}
