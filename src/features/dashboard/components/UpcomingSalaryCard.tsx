import { CalendarClock } from 'lucide-react'
import { Link } from 'react-router'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Section } from '../../../components/ui/Card'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import type { ApiError } from '../../../types/api'
import { daysUntil, formatDate, nextPayday } from '../dates'
import { naira } from '../format'
import type { IncomeSource } from '../types'

interface Props {
  income: IncomeSource | null | undefined
  loading: boolean
  error: ApiError | null
  onRetry: () => void
}

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
  return `${n}${s}`
}

/**
 * Upcoming salary from the saved income source (GET /setup/income).
 * The payday is an estimate from the saved day of the month. It is never
 * shown as a confirmed credit or as a split trigger: splits run only on a
 * confirmed salary credit.
 */
export function UpcomingSalaryCard({ income, loading, error, onRetry }: Props) {
  return (
    <Section title="Upcoming salary" description="Based on your saved income details">
      {loading && income === undefined ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Loading upcoming salary">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-10" />
        </div>
      ) : error && income === undefined ? (
        <ErrorState className="py-4" title="Income details unavailable" description="We could not load them right now." onRetry={onRetry} />
      ) : !income ? (
        <EmptyState
          className="py-4"
          icon={<CalendarClock className="size-6" />}
          title="No income source yet"
          description="Add your employer, monthly salary and payday to see your next expected salary here."
          action={
            <Link to="/settings/income" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
              Add income details
            </Link>
          }
        />
      ) : (
        <UpcomingSalaryBody income={income} />
      )}
    </Section>
  )
}

function UpcomingSalaryBody({ income }: { income: IncomeSource }) {
  const expected = income.nextPayday ?? (income.paydayDay ? nextPayday(income.paydayDay) : null)
  const days = expected ? daysUntil(expected) : null
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-4 text-sm">
        <div className="col-span-2">
          <dt className="text-muted">Employer</dt>
          <dd className="mt-0.5 font-medium text-ink">{income.employerName ?? 'Not provided'}</dd>
        </div>
        <div>
          <dt className="text-muted">Expected amount</dt>
          <dd className="mt-0.5 text-base font-semibold text-ink tabular-nums">{naira(income.monthlyAmount) ?? 'Not provided'}</dd>
        </div>
        <div>
          <dt className="text-muted">Expected payday</dt>
          <dd className="mt-0.5 text-base font-semibold text-ink">
            {expected ? formatDate(expected) : 'Not provided'}
            {days !== null && days >= 0 && (
              <span className="block text-xs font-normal text-muted">{days === 0 ? 'Today (estimate)' : `In ${days} day${days === 1 ? '' : 's'} (estimate)`}</span>
            )}
          </dd>
        </div>
      </dl>
      <p className="rounded-control bg-warning-soft px-3 py-2 text-xs text-warning">
        Estimate only{income.paydayDay ? `, from your payday on the ${ordinal(income.paydayDay)} of each month` : ''}. This is not a
        confirmation that your salary has arrived. Splits run only after PaySplit confirms the salary credit.
      </p>
    </div>
  )
}
