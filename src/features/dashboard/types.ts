/**
 * Dashboard view models. Swagger documents no response schemas for the
 * dashboard endpoints, so these are what the app reads out of each
 * response (see normalise.ts for the field names tried). Every amount is in
 * kobo. A value the API did not return is null and shows as "not
 * available"; it is never filled with a sample figure.
 */

export interface WalletBalance {
  id: string
  /** The API's wallet id, used to open the wallet; null when absent. */
  apiId: string | null
  name: string
  balance: number
  colour: string | null
  /** Category name, when the summary includes it. */
  category: string | null
}

export interface DashboardSummary {
  salaryAccountBalance: number | null
  totalSalaryReceived: number | null
  totalAllocated: number | null
  allocationPercent: number | null
  ruleCount: number | null
  walletsTotal: number | null
  walletCount: number | null
  wallets: WalletBalance[]
  beneficiaryTransfersTotal: number | null
  /** Wallet share of the salary partition, only when the summary's partition reports it (not wallet balances). */
  partitionWallets: number | null
  salaryRemaining: number | null
  nextSplitRunDate: string | null
  nextSplitFundStatus: string | null
  /** Onboarding percent from the summary, if present. */
  onboardingPercent: number | null
}

export interface CashFlowBucket {
  /** Raw period key from the API, e.g. "2026-12" or "2026-12-05". */
  period: string
  label: string
  income: number
  wallets: number
  beneficiaries: number
  /** Total outgoing allocations (wallets + beneficiaries when split out). */
  outgoing: number
}

export interface CashFlow {
  buckets: CashFlowBucket[]
  granularity: 'monthly' | 'daily'
  /** True when the API split outgoing money into wallets and beneficiaries. */
  hasBreakdown: boolean
}

export interface AllocationSegment {
  label: string
  amount: number | null
  percent: number | null
  colour: string | null
  kind: 'wallet' | 'beneficiary' | 'other'
}

export interface SplitSummary {
  monthlyBaseline: number | null
  totalAllocated: number | null
  remainder: number | null
  percentAllocated: number | null
  activeRules: number | null
  pausedRules: number | null
  segments: AllocationSegment[]
}

export type TransactionDirection = 'in' | 'out' | 'unknown'

export interface Transaction {
  /** Row key; falls back to the reference or position when the API sends no id. */
  id: string
  /** The API's own id, used to open GET /transactions/{id}; null when absent. */
  detailId: string | null
  reference: string | null
  description: string
  type: string | null
  category: string | null
  /** Signed kobo amount: negative for money leaving the salary account. */
  signedAmount: number
  direction: TransactionDirection
  status: string | null
  date: string | null
}

export interface IncomeSource {
  employerName: string | null
  monthlyAmount: number | null
  paydayDay: number | null
  /** Next payday date if the API returns one (YYYY-MM-DD). */
  nextPayday: string | null
}

export type CashFlowRange = '9m' | '6m' | '30d'
