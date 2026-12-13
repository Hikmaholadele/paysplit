import { apiClient } from '../../api/client'
import { cashFlowQuery } from './dates'
import { parseCashFlow, parseIncome, parseSplitSummary, parseSummary, parseTransactions } from './normalise'
import type { CashFlow, CashFlowRange, DashboardSummary, IncomeSource, SplitSummary, Transaction } from './types'

/** Read-only endpoints used by the dashboard. */
export const dashboardApi = {
  /** GET /dashboard/summary. */
  async summary(): Promise<DashboardSummary> {
    const { data } = await apiClient.get<unknown>('/dashboard/summary')
    return parseSummary(data)
  },

  /** GET /dashboard/cash-flow?from&to (YYYY-MM-DD, Lagos). */
  async cashFlow(range: CashFlowRange): Promise<CashFlow> {
    const { data } = await apiClient.get<unknown>('/dashboard/cash-flow', { params: cashFlowQuery(range) })
    return parseCashFlow(data)
  },

  /** GET /split-rules/summary. */
  async splitSummary(): Promise<SplitSummary> {
    const { data } = await apiClient.get<unknown>('/split-rules/summary')
    return parseSplitSummary(data)
  },

  /** GET /transactions?limit=5: the "Recent Activity & Splits" list (per Swagger). */
  async recentTransactions(): Promise<Transaction[]> {
    const { data } = await apiClient.get<unknown>('/transactions', { params: { page: 1, limit: 5 } })
    return parseTransactions(data)
  },

  /** GET /setup/income: null when no income source is saved. */
  async income(): Promise<IncomeSource | null> {
    const { data } = await apiClient.get<unknown>('/setup/income')
    return parseIncome(data)
  },
}
