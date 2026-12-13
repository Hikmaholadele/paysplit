import { Eye, EyeOff, Landmark, PiggyBank, RefreshCw, Split, TrendingUp, WalletCards } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { cn } from '../../../utils/cn'
import { useAuth } from '../../auth/authContext'
import { readOnboardingPercent } from '../../auth/onboarding'
import { kycApi, salaryAccountApi } from '../../onboarding/api'
import { dashboardApi } from '../api'
import { CashFlowChart } from '../components/CashFlowChart'
import { RecentActivity } from '../components/RecentActivity'
import { SalaryAccountOverview } from '../components/SalaryAccountOverview'
import { SplitOverviewCard } from '../components/SplitOverviewCard'
import { StatCard } from '../components/StatCard'
import { UpcomingSalaryCard } from '../components/UpcomingSalaryCard'
import { VerificationBanner } from '../components/VerificationBanner'
import { WalletsCard } from '../components/WalletsCard'
import { formatLongToday, lagosHour } from '../dates'
import { maskAccountNumber, naira } from '../format'
import type { CashFlowRange } from '../types'

const loadSummary = () => dashboardApi.summary()
const loadSplit = () => dashboardApi.splitSummary()
const loadTransactions = () => dashboardApi.recentTransactions()
const loadIncome = () => dashboardApi.income()
const loadSalaryAccount = () => salaryAccountApi.get()
const loadKyc = () => kycApi.status()

function greeting(): string {
  const hour = lagosHour()
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

/**
 * Customer dashboard (Task 6). Each section loads on its own, so one
 * failing endpoint shows an error in its card without breaking the page.
 * Values the API does not return show as "Not available", never as zero.
 */
export function DashboardPage() {
  useDocumentTitle('Dashboard')
  const { user, onboarding } = useAuth()
  const summary = useResource(loadSummary)
  const split = useResource(loadSplit)
  const transactions = useResource(loadTransactions)
  const income = useResource(loadIncome)
  const salaryAccount = useResource(loadSalaryAccount)
  const kyc = useResource(loadKyc)
  const [range, setRange] = useState<CashFlowRange>('9m')
  const [chartKey, setChartKey] = useState(0)
  const [hideBalance, setHideBalance] = useState(false)

  const refreshAll = useCallback(() => {
    summary.reload()
    split.reload()
    transactions.reload()
    income.reload()
    salaryAccount.reload()
    kyc.reload()
    setChartKey((k) => k + 1)
  }, [summary, split, transactions, income, salaryAccount, kyc])

  const refreshing = summary.loading || split.loading || transactions.loading || income.loading || salaryAccount.loading || kyc.loading
  const firstName = typeof user?.firstName === 'string' ? user.firstName : null
  const s = summary.data
  const account = salaryAccount.data
  const kycApproved = kyc.data?.overall === 'approved'
  const onboardingPercent = s?.onboardingPercent ?? readOnboardingPercent(onboarding)
  const balance = s?.salaryAccountBalance ?? account?.balance ?? null
  const activeNumber = account?.status === 'active' ? account.accounts[0]?.accountNumber : undefined
  const summaryFailed = !!summary.error && !s

  return (
    <div className="flex flex-col gap-6">
      {/* Welcome */}
      <section aria-labelledby="dashboard-title" className="flex flex-col gap-5 rounded-panel bg-[#0b1520] p-6 text-white sm:p-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm text-white/80">{formatLongToday()}</p>
          <h1 id="dashboard-title" className="mt-1 text-2xl font-medium tracking-tight sm:text-3xl">
            {greeting()}
            {firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="mt-1 text-sm text-white/80">Here is where your salary stands today.</p>
        </div>
        <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
          <Link to="/destinations" className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'border-white' })}>
            Create wallet
          </Link>
          <Link to="/destinations" className={cn(buttonClasses({ variant: 'secondary', size: 'sm' }), 'border-white/40 bg-transparent text-white hover:bg-white/10')}>
            Add beneficiary
          </Link>
          <Link to="/split-rules" className={cn(buttonClasses({ variant: 'secondary', size: 'sm' }), 'border-white/40 bg-transparent text-white hover:bg-white/10')}>
            Split rules
          </Link>
          <Button
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={refreshAll}
            leftIcon={<RefreshCw className="size-4" aria-hidden="true" />}
            className="border-white/40 bg-transparent text-white hover:bg-white/10"
          >
            Refresh
          </Button>
        </nav>
      </section>

      <VerificationBanner kyc={kyc.data} error={kyc.error} onRetry={kyc.reload} onboardingPercent={onboardingPercent} />

      {summaryFailed && (
        <div role="alert" className="flex flex-col gap-3 rounded-card border border-danger/30 bg-danger-soft p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <span className="text-ink">We could not load your balances. Other sections may still be up to date.</span>
          <Button size="sm" variant="secondary" onClick={summary.reload}>
            Try again
          </Button>
        </div>
      )}

      {/* Balances */}
      <section aria-label="Balances" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Salary account balance"
          icon={<Landmark className="size-4" />}
          loading={summary.loading && !s && salaryAccount.loading}
          value={summaryFailed && balance === null ? null : hideBalance && balance !== null ? '₦ ••••••' : naira(balance)}
          action={
            balance !== null ? (
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={hideBalance}
                aria-label={hideBalance ? 'Show balances' : 'Hide balances'}
                onClick={() => setHideBalance((v) => !v)}
                leftIcon={hideBalance ? <Eye className="size-4" aria-hidden="true" /> : <EyeOff className="size-4" aria-hidden="true" />}
              />
            ) : undefined
          }
          footer={
            activeNumber ? (
              <a href="#salary-account" className="text-primary hover:underline">
                {maskAccountNumber(activeNumber)} · View account details
              </a>
            ) : account ? (
              'No active salary account yet'
            ) : undefined
          }
        />
        <StatCard
          label="Total salary received"
          icon={<TrendingUp className="size-4" />}
          loading={summary.loading && !s}
          value={hideBalance && s?.totalSalaryReceived != null ? '₦ ••••••' : naira(s?.totalSalaryReceived)}
          footer="Confirmed salary credits"
        />
        <StatCard
          label="Split allocation"
          icon={<Split className="size-4" />}
          loading={summary.loading && !s}
          value={hideBalance && s?.totalAllocated != null ? '₦ ••••••' : naira(s?.totalAllocated)}
          footer={
            s && (s.ruleCount !== null || s.allocationPercent !== null)
              ? [s.ruleCount !== null ? `${s.ruleCount} rule${s.ruleCount === 1 ? '' : 's'}` : null, s.allocationPercent !== null ? `${Math.round(s.allocationPercent)}% of salary` : null]
                  .filter(Boolean)
                  .join(' · ')
              : undefined
          }
        />
        <StatCard
          label="Total in wallets"
          icon={<PiggyBank className="size-4" />}
          loading={summary.loading && !s}
          value={hideBalance && s?.walletsTotal != null ? '₦ ••••••' : naira(s?.walletsTotal)}
          footer={s?.walletCount != null ? `${s.walletCount} wallet${s.walletCount === 1 ? '' : 's'}` : undefined}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <CashFlowChart key={chartKey} range={range} onRangeChange={setRange} />
          <RecentActivity transactions={transactions.data} loading={transactions.loading} error={transactions.error} onRetry={transactions.reload} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <SalaryAccountOverview account={account} loading={salaryAccount.loading} error={salaryAccount.error} onRetry={salaryAccount.reload} kycApproved={kycApproved} />
          <UpcomingSalaryCard income={income.data} loading={income.loading} error={income.error} onRetry={income.reload} />
          <SplitOverviewCard split={split.data} loading={split.loading} error={split.error} onRetry={split.reload} summary={s} restricted={!!kyc.data && !kycApproved} />
          {s && (s.wallets.length > 0 || s.walletCount === 0) && <WalletsCard wallets={s.wallets} />}
        </div>
      </div>

      <p className="flex items-center gap-2 text-xs text-subtle-ink">
        <WalletCards className="size-4" aria-hidden="true" />
        Amounts are in Nigerian naira. Dates and times are in Lagos time.
      </p>
    </div>
  )
}
