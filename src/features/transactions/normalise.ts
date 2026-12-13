import { asNumber, isObject, pickNumber, pickString, unwrapData, type Json } from '../../utils/json'
import { toPage, type Page } from '../../utils/pagination'
import { humanise } from '../dashboard/format'
import { parseTransactions } from '../dashboard/normalise'
import type { DetailField, Party, Transaction, TransactionDetail } from './types'

/*
 * GET /transactions: "signedAmount is negative for money leaving the salary
 * account" (Swagger). Items reuse the dashboard reader. GET /transactions/{id}
 * ("Transaction details / receipt") has no schema; fields are read tolerantly
 * and anything else scalar is shown under "Other details".
 */

export function parseTransactionPage(body: unknown, page: number, limit: number): Page<Transaction> {
  const data = unwrapData(body)
  return toPage(data, parseTransactions(data), page, limit)
}

/** "0123456789" -> "•••• 6789"; already-masked values keep their last 4 digits. */
function maskAccount(value: string | null): string | null {
  if (!value) return null
  const digits = value.replace(/\D/g, '')
  return digits.length >= 4 ? `•••• ${digits.slice(-4)}` : null
}

function readParty(source: unknown): Party | null {
  if (typeof source === 'string') return { name: source, account: null, bank: null }
  if (!isObject(source)) return null
  const party: Party = {
    name: pickString(source, ['name', 'accountName', 'walletName', 'label']),
    account: maskAccount(pickString(source, ['accountNumber', 'maskedAccountNumber', 'account'])),
    bank: pickString(source, ['bankName', 'bank.name', 'bank']),
  }
  return party.name || party.account || party.bank ? party : null
}

function readNamed(source: unknown, nameKeys: string[]): { id: string | null; name: string } | null {
  if (!isObject(source)) return null
  const name = pickString(source, nameKeys)
  return name ? { id: pickString(source, ['id']), name } : null
}

/** Keys read into named fields, or never shown (ids, secrets, raw numbers). */
const CONSUMED = new Set([
  'id', 'reference', 'ref', 'description', 'narration', 'title', 'amount', 'signedAmount', 'currency', 'fee', 'fees', 'charge',
  'type', 'kind', 'direction', 'flow', 'status', 'createdAt', 'date', 'occurredAt', 'completedAt', 'updatedAt', 'category',
  'source', 'from', 'destination', 'to', 'wallet', 'walletName', 'beneficiary', 'beneficiaryName', 'ruleName', 'rule',
  'failureReason', 'reason', 'destinationName', 'destinationType', 'receipt', 'transaction',
])
const HIDDEN = /(^id$|Id$|token|secret|password|accountNumber|bvn|nin|userId)/i

function readExtra(record: Json): DetailField[] {
  return Object.entries(record).flatMap(([key, value]): DetailField[] => {
    if (CONSUMED.has(key) || HIDDEN.test(key)) return []
    if (typeof value === 'string' && value.trim()) return [{ label: humanise(key), value: value.trim() }]
    if (typeof value === 'number' && Number.isFinite(value)) return [{ label: humanise(key), value: String(value) }]
    if (typeof value === 'boolean') return [{ label: humanise(key), value: value ? 'Yes' : 'No' }]
    return []
  })
}

export function parseTransactionDetail(body: unknown): TransactionDetail | null {
  const data = unwrapData(body)
  // Accept { transaction }, { receipt } or the transaction itself.
  const t = isObject(data) && isObject(data.transaction) ? { ...data, ...data.transaction } : isObject(data) && isObject(data.receipt) ? { ...data, ...data.receipt } : data
  if (!isObject(t)) return null
  const id = pickString(t, ['id', 'reference'])
  if (!id) return null
  const signedRaw = pickNumber(t, ['signedAmount'])
  const amount = signedRaw ?? pickNumber(t, ['amount', 'amount.value'])
  const rawDirection = (pickString(t, ['direction', 'flow']) ?? '').toLowerCase()
  const direction: TransactionDetail['direction'] = ['in', 'credit', 'inflow'].includes(rawDirection)
    ? 'in'
    : ['out', 'debit', 'outflow'].includes(rawDirection)
      ? 'out'
      : signedRaw !== null && signedRaw !== 0
        ? signedRaw > 0
          ? 'in'
          : 'out'
        : 'unknown'
  const signedAmount = amount === null ? null : signedRaw ?? (direction === 'out' ? -Math.abs(amount) : Math.abs(amount))
  const narration = pickString(t, ['narration'])
  return {
    id: pickString(t, ['id']) ?? id,
    reference: pickString(t, ['reference', 'ref']),
    description: pickString(t, ['description', 'title', 'destinationName', 'destination.name']) ?? narration ?? 'Transaction',
    narration,
    signedAmount,
    currency: pickString(t, ['currency']),
    fee: asNumber(t.fee) ?? pickNumber(t, ['fees', 'charge', 'fee.amount']),
    type: pickString(t, ['type', 'kind', 'destinationType']),
    direction,
    status: pickString(t, ['status']),
    date: pickString(t, ['createdAt', 'date', 'occurredAt']),
    completedAt: pickString(t, ['completedAt']),
    category: pickString(t, ['category', 'category.name']),
    source: readParty(t.source ?? t.from),
    destination: readParty(t.destination ?? t.to) ?? (pickString(t, ['destinationName']) ? { name: pickString(t, ['destinationName']), account: null, bank: null } : null),
    wallet: readNamed(t.wallet, ['name']) ?? (pickString(t, ['walletName']) ? { id: pickString(t, ['walletId']), name: pickString(t, ['walletName']) as string } : null),
    beneficiary:
      readNamed(t.beneficiary, ['accountName', 'name']) ??
      (pickString(t, ['beneficiaryName']) ? { id: pickString(t, ['beneficiaryId']), name: pickString(t, ['beneficiaryName']) as string } : null),
    ruleName: pickString(t, ['ruleName', 'rule.name']),
    failureReason: pickString(t, ['failureReason', 'reason']),
    extra: readExtra(t),
  }
}
