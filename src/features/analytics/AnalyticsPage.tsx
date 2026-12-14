import { Share } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ensureApiError } from '../../api/errors'
import { PageHeader } from '../../components/PageHeader'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/States'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useResource } from '../../hooks/useResource'
import { formatNaira } from '../../utils/money'
import { dashboardApi } from '../dashboard/api'
import { CashFlowChart } from '../dashboard/components/CashFlowChart'
import { SalaryPartitionCard } from '../dashboard/components/SalaryPartitionCard'
import { StatCard } from '../dashboard/components/StatCard'
import type { CashFlowRange } from '../dashboard/types'
import { saveFile, transactionsApi } from '../transactions/api'
import { exportError } from '../transactions/messages'
import { EMPTY_FILTERS } from '../transactions/types'
import { walletsApi } from '../wallets/api'

const loadSummary = () => dashboardApi.summary()
const loadSplit = () => dashboardApi.splitSummary()
const loadWallets = () => walletsApi.list()

const RANGE_TEXT: Record<CashFlowRange, string> = { '9m': 'last 9 months', '6m': 'last 6 months', '30d': 'last 30 days' }

/**
 * Analytics, laid out as the Web Design analytics screen. The API has no
 * analytics endpoint, so every figure is computed from documented
 * endpoints: GET /dashboard/cash-flow (inflow and distributed totals),
 * GET /split-rules/summary (rule counts), GET /wallets (goal attainment) and
 * GET /dashboard/summary (salary partition). Rule execution success is not
 * shown: no endpoint reports it.
 */
export function AnalyticsPage() {
  useDocumentTitle('Analytics')
  const [range, setRange] = useState<CashFlowRange>('9m')
  const loadFlow = useCallback(() => dashboardApi.cashFlow(range), [range])
  const flow = useResource(loadFlow)
  const summary = useResource(loadSummary)
  const split = useResource(loadSplit)
  const wallets = useResource(loadWallets)
  const [exporting, setExporting] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const buckets = flow.data?.buckets ?? []
  const inflow = flow.data ? buckets.reduce((sum, b) => sum + b.income, 0) : null
  const paidMonths = buckets.filter((b) => b.income > 0).length
  const distributed = flow.data ? buckets.reduce((sum, b) => sum + Math.abs(b.outgoing), 0) : null
  const rate = inflow && distributed !== null ? Math.round((distributed / inflow) * 100) : null

  const targeted = wallets.data?.filter((w) => w.targetAmount !== null && w.targetAmount > 0) ?? []
  const met = targeted.filter((w) => (w.progress ?? (w.balance / (w.targetAmount ?? 1)) * 100) >= 100).length
  const attainment = targeted.length > 0 ? Math.round((met / targeted.length) * 100) : null

  async function handleExport() {
    setExporting(true)
    setMessage(null)
    try {
      const file = await transactionsApi.exportCsv(EMPTY_FILTERS)
      saveFile(file)
      setMessage({ tone: 'success', text: `Your statement was downloaded as ${file.filename}.` })
    } catch (err) {
      setMessage({ tone: 'error', text: exportError(ensureApiError(err)) })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Analytics"
        actions={
          <Button variant="secondary" leftIcon={<Share className="size-4" aria-hidden="true" />} loading={exporting} onClick={handleExport}>
            Export
          </Button>
        }
      />
      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      <div className="flex flex-col gap-4 rounded-[2rem] border border-border bg-surface p-3 sm:p-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Salary Received"
            loading={flow.loading && !flow.data}
            value={inflow !== null ? formatNaira(inflow, { decimals: false }) : null}
            footer={flow.data ? `${paidMonths} ${flow.data.granularity === 'daily' ? (paidMonths === 1 ? 'day' : 'days') : paidMonths === 1 ? 'month' : 'months'} with salary · ${RANGE_TEXT[range]}` : undefined}
          />
          <StatCard
            label="Total Funds Distributed"
            loading={flow.loading && !flow.data}
            value={distributed !== null ? formatNaira(distributed, { decimals: false }) : null}
            footer={flow.data ? (rate !== null ? `To wallets and beneficiaries · ${rate}% of salary received` : 'To wallets and beneficiaries') : undefined}
          />
          <StatCard
            label="Split Rules"
            loading={split.loading && !split.data}
            value={split.data?.activeRules != null ? `${split.data.activeRules} active` : null}
            footer={split.data?.pausedRules != null ? `${split.data.pausedRules} paused` : undefined}
            footerEnd={split.data?.percentAllocated != null ? `${split.data.percentAllocated}% of salary allocated` : undefined}
            to="/split-rules"
            linkLabel="Open split rules"
          />
          <StatCard
            label="Wallet Target Attainment"
            loading={wallets.loading && !wallets.data}
            value={attainment !== null ? `${attainment}%` : targeted.length === 0 && wallets.data ? 'No targets' : null}
            footer={!wallets.data ? undefined : targeted.length > 0 ? `${met} of ${targeted.length} wallet targets met` : 'Add a target to a wallet to track it here'}
            to="/destinations"
            linkLabel="Open wallets"
          />
        </div>
        {flow.error && !flow.data && <Alert tone="error">The cash flow figures could not be loaded. The chart below has a retry.</Alert>}

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div className="min-w-0 rounded-3xl border border-border">
            <CashFlowChart range={range} onRangeChange={setRange} />
          </div>
          <SalaryPartitionCard summary={summary.data} loading={summary.loading && !summary.data} failed={!!summary.error && !summary.data} onRetry={summary.reload} hidden={false} />
        </div>
      </div>
    </div>
  )
}
