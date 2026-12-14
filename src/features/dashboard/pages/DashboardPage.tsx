import { ArrowUp, Eye, EyeOff, WalletCards } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router'
import { StatusBadge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Skeleton } from '../../../components/ui/States'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { AccountPanel } from '../../auth/components/AccountMenu'
import { useAuth } from '../../auth/authContext'
import { readOnboardingPercent } from '../../auth/onboarding'
import { kycApi, salaryAccountApi } from '../../onboarding/api'
import { SetupChecklistModal } from '../../setup/SetupChecklistModal'
import { WalletFormModal } from '../../wallets/components/WalletFormModal'
import { useWalletOptions } from '../../wallets/useWalletOptions'
import { dashboardApi } from '../api'
import { CashFlowChart } from '../components/CashFlowChart'
import { DashboardHero } from '../components/DashboardHero'
import { OnboardingBanner, type ChecklistState } from '../components/OnboardingBanner'
import { RecentActivity } from '../components/RecentActivity'
import { SalaryPartitionCard } from '../components/SalaryPartitionCard'
import { StatCard } from '../components/StatCard'
import { UpcomingSalaryCard } from '../components/UpcomingSalaryCard'
import { VerificationBanner } from '../components/VerificationBanner'
import { WalletsCard } from '../components/WalletsCard'
import { formatDate } from '../dates'
import { naira } from '../format'
import type { CashFlowRange } from '../types'

const loadSummary = () => dashboardApi.summary()
const loadSplit = () => dashboardApi.splitSummary()
const loadIncome = () => dashboardApi.income()
const loadSalaryAccount = () => salaryAccountApi.get()
const loadKyc = () => kycApi.status()

const HIDDEN = '₦ ••••••'

/**
 * Customer dashboard, laid out as the Figma "Dashboard" frames. Each section
 * loads on its own, so one failing endpoint shows an error in its card
 * without breaking the page. Values the API does not return show as "Not
 * available", never as zero.
 */
export function DashboardPage() {
  useDocumentTitle('Dashboard')
  const navigate = useNavigate()
  const { user, onboarding } = useAuth()
  const summary = useResource(loadSummary)
  const split = useResource(loadSplit)
  const income = useResource(loadIncome)
  const salaryAccount = useResource(loadSalaryAccount)
  const kyc = useResource(loadKyc)
  const { categories, colourOptions } = useWalletOptions()
  const [range, setRange] = useState<CashFlowRange>('9m')
  const [chartKey, setChartKey] = useState(0)
  const [hideBalance, setHideBalance] = useState(false)
  const [dialog, setDialog] = useState<'none' | 'account' | 'wallet' | 'setup'>('none')
  const [activityKey, setActivityKey] = useState(0)

  const reloadAll = useCallback(() => {
    summary.reload()
    split.reload()
    income.reload()
    salaryAccount.reload()
    kyc.reload()
    setChartKey((k) => k + 1)
    setActivityKey((k) => k + 1)
  }, [summary, split, income, salaryAccount, kyc])

  const firstName = typeof user?.firstName === 'string' ? user.firstName : null
  const fullName = [user?.firstName, user?.lastName].filter((v) => typeof v === 'string' && v).join(' ')
  const s = summary.data
  const account = salaryAccount.data
  const kycApproved = kyc.data?.overall === 'approved'
  const onboardingPercent = s?.onboardingPercent ?? readOnboardingPercent(onboarding)
  const balance = s?.salaryAccountBalance ?? account?.balance ?? null
  const activeNumber = account?.status === 'active' ? account.accounts[0]?.accountNumber : undefined
  const summaryFailed = !!summary.error && !s
  const statsLoading = summary.loading && !s

  const ruleCount = split.data ? (split.data.activeRules ?? 0) + (split.data.pausedRules ?? 0) : (s?.ruleCount ?? null)
  const kycState: ChecklistState = kycApproved ? 'done' : kyc.data?.overall === 'pending_review' ? 'review' : 'todo'
  const setupState: ChecklistState = income.data && ruleCount !== null && ruleCount > 0 ? 'done' : 'todo'
  const showOnboarding =
    !!kyc.data && (kyc.data.overall === 'not_started' || kyc.data.overall === 'in_progress' || kyc.data.overall === 'approved') &&
    (!kycApproved || setupState !== 'done' || (onboardingPercent !== null && onboardingPercent < 100))
  const mask = (value: number | null | undefined) => (hideBalance && value != null ? HIDDEN : naira(value))

  return (
    <div className="flex flex-col gap-6">
      <DashboardHero firstName={firstName} onCreateWallet={() => setDialog('wallet')} />

      {showOnboarding ? (
        <OnboardingBanner percent={onboardingPercent} kyc={kycState} setup={setupState} onStartSetup={() => setDialog('setup')} />
      ) : (
        <VerificationBanner kyc={kyc.data} error={kyc.error} onRetry={kyc.reload} onboardingPercent={onboardingPercent} />
      )}

      {summaryFailed && (
        <div role="alert" className="flex flex-col gap-3 rounded-card border border-danger/30 bg-danger-soft p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <span className="text-ink">We could not load your balances. Other sections may still be up to date.</span>
          <Button size="sm" variant="secondary" onClick={summary.reload}>
            Try again
          </Button>
        </div>
      )}

      {/* Balances */}
      <section aria-label="Balances" className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))]">
        <div className="flex flex-col justify-center gap-2 py-2 md:col-span-2 xl:col-span-1">
          <h2 className="text-base text-ink">Salary Account Balance</h2>
          {summary.loading && !s && salaryAccount.loading ? (
            <Skeleton className="h-12 w-2/3" />
          ) : (
            <p className="flex items-center gap-3">
              <span className="text-4xl font-semibold tracking-tight text-ink tabular-nums">
                {balance === null ? <span className="text-base font-normal text-subtle-ink">Not available</span> : hideBalance ? HIDDEN : naira(balance)}
              </span>
              {balance !== null && (
                <button
                  type="button"
                  aria-pressed={hideBalance}
                  aria-label={hideBalance ? 'Show balances' : 'Hide balances'}
                  onClick={() => setHideBalance((v) => !v)}
                  className="grid size-10 place-items-center rounded-full text-ink hover:bg-subtle"
                >
                  {hideBalance ? <EyeOff className="size-6" aria-hidden="true" /> : <Eye className="size-6" aria-hidden="true" />}
                </button>
              )}
            </p>
          )}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            {activeNumber ? (
              <span className="tabular-nums">
                *****{activeNumber.slice(-4)} {account?.accounts[0]?.accountName ?? fullName}
              </span>
            ) : account ? (
              <span>
                {account.status === 'pending'
                  ? 'Salary account being set up'
                  : account.status === 'failed'
                    ? 'Salary account setup failed'
                    : account.status === 'closed'
                      ? 'Salary account closed'
                      : 'No active salary account yet'}
              </span>
            ) : null}
            <button type="button" onClick={() => setDialog('account')} className="font-medium text-primary underline-offset-2 hover:underline">
              View Account Details
            </button>
          </p>
        </div>
        <StatCard
          label="Split Allocation"
          to="/split-rules"
          linkLabel="Open split rules"
          loading={statsLoading}
          value={mask(s?.totalAllocated)}
          footer={ruleCount !== null ? `${ruleCount} split${ruleCount === 1 ? '' : 's'} running` : undefined}
          footerEnd={
            s?.allocationPercent != null ? (
              <span className="flex items-center gap-1 text-positive">
                <ArrowUp className="size-4" aria-hidden="true" />
                {Math.round(s.allocationPercent)}% of Salary
              </span>
            ) : undefined
          }
        />
        <StatCard
          label="Total in Wallets"
          to="/destinations"
          linkLabel="Open wallets"
          loading={statsLoading}
          value={mask(s?.walletsTotal)}
          footer="Active wallets"
          footerEnd={s?.walletCount != null ? `${s.walletCount} wallet${s.walletCount === 1 ? '' : 's'}` : undefined}
        />
        <StatCard
          label="Expected Next Split Run"
          to="/split-rules"
          linkLabel="Open split rules"
          loading={statsLoading}
          value={s?.nextSplitRunDate ? formatDate(s.nextSplitRunDate) : s ? '—' : null}
          footer="Fund Status:"
          footerEnd={s?.nextSplitFundStatus ? <StatusBadge status={s.nextSplitFundStatus} /> : s ? 'Not available' : undefined}
        />
      </section>

      <div className="grid gap-4 rounded-[2rem] border border-border bg-surface p-3 sm:p-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <CashFlowChart key={`chart-${chartKey}`} range={range} onRangeChange={setRange} />
          <RecentActivity key={`activity-${activityKey}`} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <SalaryPartitionCard summary={s} loading={statsLoading} failed={summaryFailed} onRetry={summary.reload} hidden={hideBalance} />
          {s && <WalletsCard wallets={s.wallets} hidden={hideBalance} onCreateWallet={() => setDialog('wallet')} />}
          <UpcomingSalaryCard income={income.data} loading={income.loading} error={income.error} onRetry={income.reload} />
        </div>
      </div>

      <p className="flex items-center gap-2 text-xs text-subtle-ink">
        <WalletCards className="size-4" aria-hidden="true" />
        Amounts are in Nigerian naira. Dates and times are in Lagos time.
      </p>

      <AccountPanel open={dialog === 'account'} onClose={() => setDialog('none')} />
      <WalletFormModal
        open={dialog === 'wallet'}
        onClose={() => setDialog('none')}
        categories={categories.data}
        categoriesError={!!categories.error}
        onRetryCategories={categories.reload}
        colours={colourOptions}
        onSaved={(wallet) => {
          setDialog('none')
          if (wallet) navigate(`/destinations/wallets/${encodeURIComponent(wallet.id)}`, { state: { notice: `"${wallet.name}" was created.` } })
          else reloadAll()
        }}
      />
      <SetupChecklistModal open={dialog === 'setup'} onClose={() => setDialog('none')} onChanged={reloadAll} kycApproved={kyc.data ? kycApproved : null} />
    </div>
  )
}
