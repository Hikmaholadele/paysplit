import { asNumber, asString, isObject, pickArray, pickNumber, pickString, unwrapData } from '../../utils/json'
import { formatPeriodLabel } from './dates'
import type {
  AllocationSegment,
  CashFlow,
  CashFlowBucket,
  DashboardSummary,
  IncomeSource,
  SplitSummary,
  Transaction,
  TransactionDirection,
  WalletBalance,
} from './types'

/*
 * Swagger gives each dashboard endpoint a summary line but no response
 * schema. The field names below are read from those summaries (documented)
 * plus common alternatives (assumed). Values that are not found stay null.
 *
 * Documented:
 * - GET /dashboard/summary: "Balance, split allocation, wallets total,
 *   next split run, partition, onboarding".
 * - GET /dashboard/cash-flow: monthly buckets (last 9 months) by default,
 *   daily buckets for ranges up to 62 days; `from`/`to` YYYY-MM-DD (Lagos).
 * - GET /split-rules/summary: "Monthly salary baseline, total allocated,
 *   remainder and the allocation bar".
 * - GET /transactions: `signedAmount` is negative for money leaving the
 *   salary account; `type` all|wallet|beneficiary|salary; `status`
 *   pending|success|failed|reversed.
 * - GET /setup/income: null if not set; fields employerName, monthlyAmount
 *   (kobo), paydayDay (from the PUT body).
 */

// ------------------------------------------------------------------ summary

function readWallets(source: unknown): WalletBalance[] {
  const list = pickArray(source, ['wallets.items', 'wallets.list', 'wallets', 'walletBalances'])
  if (!list) return []
  return list.flatMap((item, index): WalletBalance[] => {
    if (!isObject(item)) return []
    const name = pickString(item, ['name', 'walletName'])
    const balance = pickNumber(item, ['balance', 'balance.available', 'amount'])
    if (!name || balance === null) return []
    return [{
      id: pickString(item, ['id']) ?? `${name}-${index}`,
      apiId: pickString(item, ['id']),
      name,
      balance,
      colour: pickString(item, ['accentColor', 'color', 'colour']),
      category: pickString(item, ['category.name', 'categoryName', 'category']),
    }]
  })
}

export function parseSummary(body: unknown): DashboardSummary {
  const s = unwrapData(body)
  const wallets = readWallets(s)
  return {
    salaryAccountBalance: pickNumber(s, ['salaryAccount.balance', 'salaryAccountBalance', 'balance.salaryAccount', 'balance.available', 'balance.amount', 'balance']),
    totalSalaryReceived: pickNumber(s, ['totalSalaryReceived', 'salaryReceived', 'salary.totalReceived', 'salary.received', 'balance.salaryReceived', 'partition.salaryReceived', 'partition.salary', 'totals.salaryReceived']),
    totalAllocated: pickNumber(s, ['splitAllocation.amount', 'splitAllocation.total', 'splitAllocation.totalAllocated', 'splitAllocation', 'totalAllocated', 'partition.allocated', 'partition.totalAllocated']),
    allocationPercent: pickNumber(s, ['splitAllocation.percentOfSalary', 'splitAllocation.percent', 'splitAllocation.percentage']),
    ruleCount: pickNumber(s, ['splitAllocation.ruleCount', 'splitAllocation.rules', 'splitAllocation.activeRules', 'activeRules']),
    walletsTotal: pickNumber(s, ['wallets.total', 'wallets.totalBalance', 'walletsTotal', 'totalInWallets', 'partition.walletsTotal', 'partition.wallets']),
    walletCount: pickNumber(s, ['wallets.count']) ?? (pickArray(s, ['wallets.items', 'wallets.list', 'wallets', 'walletBalances']) ? wallets.length : null),
    wallets,
    beneficiaryTransfersTotal: pickNumber(s, ['partition.beneficiariesTotal', 'partition.beneficiaries', 'beneficiaryTransfers.total', 'beneficiaryTransfers', 'beneficiaries.total', 'beneficiariesTotal', 'totalBeneficiaryTransfers']),
    partitionWallets: pickNumber(s, ['partition.walletsTotal', 'partition.wallets', 'partition.walletAllocations']),
    salaryRemaining: pickNumber(s, ['partition.salaryRemaining', 'partition.remaining', 'salaryRemaining']),
    nextSplitRunDate: pickString(s, ['nextSplitRun.date', 'nextSplitRun.expectedAt', 'nextSplitRun.scheduledFor', 'nextSplitRun.expectedDate', 'nextSplitRun']),
    nextSplitFundStatus: pickString(s, ['nextSplitRun.fundStatus', 'nextSplitRun.status']),
    onboardingPercent: pickNumber(s, ['onboarding.progress.percent', 'onboarding.percent']),
  }
}

// ---------------------------------------------------------------- cash flow

const pos = (value: number | null) => (value === null ? 0 : Math.abs(value))

export function parseCashFlow(body: unknown): CashFlow {
  const data = unwrapData(body)
  const list = pickArray(data, ['buckets', 'items', 'series', 'points', 'months', 'days', '']) ?? []
  let hasBreakdown = false
  const buckets = list.flatMap((item): CashFlowBucket[] => {
    if (!isObject(item)) return []
    const period = pickString(item, ['period', 'bucket', 'month', 'date', 'start', 'label'])
    if (!period) return []
    const wallets = pickNumber(item, ['wallets', 'walletAllocations', 'toWallets', 'wallet', 'walletsTotal'])
    const beneficiaries = pickNumber(item, ['beneficiaries', 'beneficiaryTransfers', 'toBeneficiaries', 'beneficiary', 'beneficiariesTotal'])
    if (wallets !== null || beneficiaries !== null) hasBreakdown = true
    const outgoing = pickNumber(item, ['outgoing', 'outflow', 'out', 'allocated', 'debit', 'totalOut'])
    return [
      {
        period,
        label: pickString(item, ['label']) ?? formatPeriodLabel(period),
        income: pos(pickNumber(item, ['income', 'salary', 'salaryReceived', 'inflow', 'in', 'credit', 'received', 'totalIn'])),
        wallets: pos(wallets),
        beneficiaries: pos(beneficiaries),
        outgoing: wallets !== null || beneficiaries !== null ? pos(wallets) + pos(beneficiaries) : pos(outgoing),
      },
    ]
  })
  const granularityRaw = pickString(data, ['granularity', 'interval', 'bucket', 'resolution'])
  const granularity = granularityRaw?.toLowerCase().startsWith('day') || buckets.some((b) => /^\d{4}-\d{2}-\d{2}/.test(b.period)) ? 'daily' : 'monthly'
  return { buckets, granularity, hasBreakdown }
}

// ------------------------------------------------------------ split summary

function segmentKind(value: string | null): AllocationSegment['kind'] {
  const k = (value ?? '').toLowerCase()
  if (k.includes('wallet')) return 'wallet'
  if (k.includes('beneficiar')) return 'beneficiary'
  return 'other'
}

export function parseSplitSummary(body: unknown): SplitSummary {
  const s = unwrapData(body)
  const bar = pickArray(s, ['allocationBar', 'allocationBar.segments', 'bar', 'segments', 'allocations', 'breakdown']) ?? []
  const segments = bar.flatMap((item): AllocationSegment[] => {
    if (!isObject(item)) return []
    const label = pickString(item, ['label', 'name', 'ruleName', 'destinationName', 'destination.name'])
    const amount = pickNumber(item, ['amount', 'value', 'allocated'])
    const percent = pickNumber(item, ['percent', 'percentage', 'share'])
    if (!label || (amount === null && percent === null)) return []
    return [{ label, amount, percent, colour: pickString(item, ['accentColor', 'color', 'colour']), kind: segmentKind(pickString(item, ['type', 'destinationType', 'kind'])) }]
  })
  return {
    monthlyBaseline: pickNumber(s, ['monthlySalaryBaseline', 'monthlyBaseline', 'salaryBaseline', 'baseline', 'monthlySalary', 'baseline.amount']),
    totalAllocated: pickNumber(s, ['totalAllocated', 'allocated', 'total.allocated']),
    remainder: pickNumber(s, ['remainder', 'remaining', 'unallocated']),
    percentAllocated: pickNumber(s, ['percentAllocated', 'allocatedPercent', 'allocationPercent']),
    activeRules: pickNumber(s, ['activeRules', 'activeCount', 'counts.active', 'rules.active', 'activeRuleCount']),
    pausedRules: pickNumber(s, ['pausedRules', 'pausedCount', 'counts.paused', 'rules.paused', 'pausedRuleCount']),
    segments,
  }
}

// ------------------------------------------------------------- transactions

function readDirection(item: unknown, signed: number | null): TransactionDirection {
  const raw = pickString(item, ['direction', 'flow'])?.toLowerCase()
  if (raw === 'in' || raw === 'credit' || raw === 'inflow') return 'in'
  if (raw === 'out' || raw === 'debit' || raw === 'outflow') return 'out'
  if (signed !== null && signed !== 0) return signed > 0 ? 'in' : 'out'
  return 'unknown'
}

export function parseTransactions(body: unknown): Transaction[] {
  const data = unwrapData(body)
  const list = pickArray(data, ['items', 'transactions', 'results', 'rows', 'data', '']) ?? []
  return list.flatMap((item, index): Transaction[] => {
    if (!isObject(item)) return []
    const signedRaw = pickNumber(item, ['signedAmount'])
    const amount = signedRaw ?? pickNumber(item, ['amount', 'amount.value'])
    if (amount === null) return []
    const direction = readDirection(item, signedRaw)
    // Without signedAmount, apply the sign from the direction.
    const signedAmount = signedRaw ?? (direction === 'out' ? -Math.abs(amount) : Math.abs(amount))
    const description =
      pickString(item, ['description', 'narration', 'destinationName', 'destination.name', 'title', 'ruleName', 'counterparty', 'reference']) ??
      'Transaction'
    return [
      {
        id: pickString(item, ['id', 'reference']) ?? String(index),
        detailId: pickString(item, ['id']),
        reference: pickString(item, ['reference', 'ref']),
        description,
        type: pickString(item, ['type', 'kind', 'destinationType']),
        category: pickString(item, ['category']),
        signedAmount,
        direction,
        status: pickString(item, ['status']),
        date: pickString(item, ['createdAt', 'date', 'occurredAt', 'completedAt', 'updatedAt']),
      },
    ]
  })
}

// ------------------------------------------------------------------- income

export function parseIncome(body: unknown): IncomeSource | null {
  const data = unwrapData(body)
  const source = isObject(data) && isObject(data.income) ? data.income : data
  if (!isObject(source)) return null
  const income: IncomeSource = {
    employerName: asString(source.employerName) ?? pickString(source, ['employer', 'employer.name']),
    monthlyAmount: asNumber(source.monthlyAmount) ?? pickNumber(source, ['monthlySalary', 'amount']),
    paydayDay: asNumber(source.paydayDay) ?? pickNumber(source, ['payday', 'paydayDayOfMonth']),
    nextPayday: pickString(source, ['nextPayday', 'nextExpectedPayday', 'expectedPayday', 'nextPaydayDate']),
  }
  return income.employerName || income.monthlyAmount !== null || income.paydayDay !== null ? income : null
}
