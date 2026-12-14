import { ArrowLeft, Printer, Receipt } from 'lucide-react'
import { useCallback } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Card } from '../../../components/ui/Card'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { transactionsApi } from '../api'
import { readDetailLinkState } from '../links'
import { TransactionDetailBody } from '../components/TransactionDetailBody'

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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        {backLink}
        <Button variant="secondary" size="sm" leftIcon={<Printer className="size-4" aria-hidden="true" />} onClick={() => window.print()}>
          Print receipt
        </Button>
      </div>

      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 print:max-w-none">
        <h1 className="text-2xl font-medium tracking-tight text-ink">Transaction Details</h1>
        <TransactionDetailBody tx={tx} />
      </div>
    </div>
  )
}
