import { isObject, pickArray, pickNumber, pickString, unwrapData } from '../../utils/json'
import { toPage, type Page } from '../../utils/pagination'
import { parseLinkedRule } from '../wallets/normalise'
import type { Bank, Beneficiary, BeneficiaryTransaction, ResolvedAccount, TransferDirection } from './types'

/*
 * Readers for beneficiary responses. Documented in Swagger:
 * - GET /banks: [{ code, name }] sorted by name.
 * - POST /beneficiaries/resolve: { bankCode, bankName, accountNumber, accountName }.
 * - GET /beneficiaries/{id}: "account, total allocated, linked rule".
 * - GET /beneficiaries/{id}/transactions: "Transfer history for one beneficiary".
 * Other field names are assumptions, read tolerantly.
 */

export function parseBanks(body: unknown): Bank[] {
  const list = pickArray(unwrapData(body), ['', 'banks', 'items']) ?? []
  const seen = new Set<string>()
  return list.flatMap((item): Bank[] => {
    const code = pickString(item, ['code', 'bankCode'])
    const name = pickString(item, ['name', 'bankName'])
    if (!code || !name || seen.has(code)) return []
    seen.add(code)
    return [{ code, name }]
  })
}

export function parseResolvedAccount(body: unknown, request: { bankCode: string; accountNumber: string }): ResolvedAccount | null {
  const data = unwrapData(body)
  const accountName = pickString(data, ['accountName', 'account_name', 'name'])
  if (!accountName) return null
  return {
    bankCode: pickString(data, ['bankCode']) ?? request.bankCode,
    bankName: pickString(data, ['bankName', 'bank.name']),
    accountNumber: pickString(data, ['accountNumber']) ?? request.accountNumber,
    accountName,
  }
}

/** Last four digits of a full or already masked account number ("******5678"). */
export function lastFour(value: string | null): string | null {
  if (!value) return null
  const digits = value.replace(/\D/g, '')
  return digits.length >= 4 ? digits.slice(-4) : null
}

export function parseBeneficiary(body: unknown): Beneficiary | null {
  const data = unwrapData(body)
  const b = isObject(data) && isObject(data.beneficiary) ? { ...data, ...data.beneficiary } : data
  if (!isObject(b)) return null
  const id = pickString(b, ['id'])
  const name = pickString(b, ['accountName', 'name', 'account.accountName', 'account.name'])
  if (!id || !name) return null
  return {
    id,
    name,
    bankCode: pickString(b, ['bankCode', 'bank.code', 'account.bankCode']),
    bankName: pickString(b, ['bankName', 'bank.name', 'account.bankName', 'bank']),
    accountLast4: lastFour(pickString(b, ['accountNumberLast4', 'last4', 'maskedAccountNumber', 'accountNumber', 'account.accountNumber', 'account.maskedAccountNumber'])),
    categoryId: pickString(b, ['categoryId', 'category.id']),
    categoryName: pickString(b, ['category.name', 'categoryName', 'category']),
    status: pickString(b, ['status']),
    narration: pickString(b, ['narration']),
    rule: parseLinkedRule(b),
    totalAllocated: pickNumber(b, ['totalAllocated', 'allocatedTotal', 'totals.allocated', 'totalSent']),
    createdAt: pickString(b, ['createdAt']),
    updatedAt: pickString(b, ['updatedAt']),
  }
}

export function parseBeneficiaryPage(body: unknown, page: number, limit: number): Page<Beneficiary> {
  const data = unwrapData(body)
  const list = pickArray(data, ['items', 'beneficiaries', 'results', 'rows', 'data', '']) ?? []
  const items = list.flatMap((item) => {
    const beneficiary = parseBeneficiary(item)
    return beneficiary ? [beneficiary] : []
  })
  return toPage(data, items, page, limit)
}

/**
 * Every entry is a transfer to this beneficiary, so it is money out of the
 * salary account unless the API says otherwise (e.g. a reversal).
 */
function readDirection(item: unknown): TransferDirection {
  const raw = (pickString(item, ['direction', 'flow']) ?? '').toLowerCase()
  if (['in', 'credit', 'inflow'].includes(raw)) return 'in'
  if (['out', 'debit', 'outflow'].includes(raw)) return 'out'
  const kind = (pickString(item, ['type', 'kind']) ?? '').toLowerCase()
  if (/(revers|refund|credit)/.test(kind)) return 'in'
  return 'out'
}

export function parseBeneficiaryTransactions(body: unknown, page: number, limit: number): Page<BeneficiaryTransaction> {
  const data = unwrapData(body)
  const list = pickArray(data, ['items', 'transactions', 'results', 'rows', 'data', '']) ?? []
  const items = list.flatMap((item, index): BeneficiaryTransaction[] => {
    if (!isObject(item)) return []
    const amount = pickNumber(item, ['amount', 'signedAmount', 'amount.value'])
    if (amount === null) return []
    return [
      {
        id: pickString(item, ['id', 'reference']) ?? `${page}-${index}`,
        detailId: pickString(item, ['transactionId', 'id']),
        description: pickString(item, ['description', 'narration', 'title', 'reference']) ?? 'Transfer',
        type: pickString(item, ['type', 'kind']),
        amount: Math.abs(amount),
        direction: readDirection(item),
        status: pickString(item, ['status']),
        date: pickString(item, ['createdAt', 'date', 'occurredAt', 'completedAt']),
        reference: pickString(item, ['reference']),
      },
    ]
  })
  return toPage(data, items, page, limit)
}
