import { Receipt } from 'lucide-react'
import { Link } from 'react-router'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Section } from '../../../components/ui/Card'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import type { ApiError } from '../../../types/api'
import { TransactionTable } from '../../transactions/components/TransactionTable'
import type { Transaction } from '../types'

interface Props {
  transactions: Transaction[] | undefined
  loading: boolean
  error: ApiError | null
  onRetry: () => void
}

/** The five latest transactions (GET /transactions?limit=5), each opening its details. */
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
        <TransactionTable caption="Recent transactions" rows={transactions} backLabel="Back to dashboard" />
      )}
    </Section>
  )
}
