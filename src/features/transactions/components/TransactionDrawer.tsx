import { ExternalLink, Receipt } from 'lucide-react'
import { useCallback } from 'react'
import { Link, useLocation } from 'react-router'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Modal } from '../../../components/ui/Modal'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { transactionsApi } from '../api'
import { detailLinkState, transactionPath } from '../links'
import { TransactionDetailBody } from './TransactionDetailBody'

function DrawerContent({ id }: { id: string }) {
  const load = useCallback(() => transactionsApi.get(id), [id])
  const { data: tx, error, loading, reload } = useResource(load)
  if (loading && !tx) {
    return (
      <div role="status" aria-label="Loading transaction" className="flex flex-col gap-3">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    )
  }
  if (!tx) {
    return error?.status === 404 ? (
      <EmptyState icon={<Receipt className="size-6" />} title="Transaction not found" description="It may not exist, or it may not belong to your account." />
    ) : (
      <ErrorState title="We could not load this transaction" description="Please try again." onRetry={reload} />
    )
  }
  return <TransactionDetailBody tx={tx} />
}

/** Web Design "Transaction Details" side panel (GET /transactions/{id}). */
export function TransactionDrawer({ id, onClose, backLabel }: { id: string | null; onClose: () => void; backLabel: string }) {
  const location = useLocation()
  return (
    <Modal
      open={id !== null}
      onClose={onClose}
      title="Transaction Details"
      placement="right"
      footer={
        id ? (
          <Link to={transactionPath(id)} state={detailLinkState(location, backLabel)} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
            <ExternalLink className="size-4" aria-hidden="true" /> Open receipt
          </Link>
        ) : null
      }
    >
      {id && <DrawerContent key={id} id={id} />}
    </Modal>
  )
}
