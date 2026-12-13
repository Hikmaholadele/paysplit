import { asNumber, isObject, pickArray, pickNumber, pickString, unwrapData } from '../../utils/json'
import { colourLabel, swatch } from './colours'
import type { AccentOption, Category, LinkedRule, Page, Wallet, WalletTransaction, WalletTxDirection } from './types'

/*
 * Readers for wallet responses. Documented in Swagger:
 * - GET /wallets: "List wallets with balance, target and goal progress".
 * - GET /wallets/{id}: "available balance, total allocated, total moved
 *   back, linked rule".
 * - GET /wallets/activity: direction in = allocations into wallets,
 *   out = moved back to salary.
 * - GET /wallets/{id}/transactions: filter all | allocated | moved.
 * - GET /categories: [{ id, name, slug }] (confirmed against the live API).
 * Field names beyond those words are assumptions, read tolerantly.
 */

export function parseCategories(body: unknown): Category[] {
  const list = pickArray(unwrapData(body), ['', 'categories', 'items']) ?? []
  return list.flatMap((item): Category[] => {
    const id = pickString(item, ['id'])
    const name = pickString(item, ['name'])
    return id && name ? [{ id, name, slug: pickString(item, ['slug']) ?? name.toLowerCase() }] : []
  })
}

/** Accepts ["green", ...] or [{ value|key|name, label?, hex? }]. */
export function parseAccentOptions(body: unknown): AccentOption[] {
  const list = pickArray(unwrapData(body), ['', 'colors', 'colours', 'items', 'options']) ?? []
  return list.flatMap((item): AccentOption[] => {
    if (typeof item === 'string') return [{ value: item, label: colourLabel(item), hex: swatch(item) }]
    if (!isObject(item)) return []
    const value = pickString(item, ['value', 'key', 'name', 'id', 'color'])
    if (!value) return []
    return [{ value, label: pickString(item, ['label', 'displayName']) ?? colourLabel(value), hex: swatch(value, pickString(item, ['hex', 'hexCode', 'colorHex'])) }]
  })
}

function readRule(source: unknown): LinkedRule | null {
  const raw = [source && isObject(source) ? source.linkedRule : null, isObject(source) ? source.rule : null, isObject(source) ? source.splitRule : null].find(isObject)
  if (!raw) return null
  return {
    id: pickString(raw, ['id']),
    name: pickString(raw, ['name', 'ruleName']),
    status: pickString(raw, ['status']),
    method: pickString(raw, ['allocationType', 'allocationMethod', 'method', 'type']),
    value: pickNumber(raw, ['allocationValue', 'value', 'percentage', 'amount']),
  }
}

export function parseWallet(body: unknown): Wallet | null {
  const data = unwrapData(body)
  const w = isObject(data) && isObject(data.wallet) ? { ...data, ...data.wallet } : data
  if (!isObject(w)) return null
  const id = pickString(w, ['id'])
  const name = pickString(w, ['name'])
  if (!id || !name) return null
  const balance = pickNumber(w, ['availableBalance', 'balance', 'balance.available', 'currentBalance']) ?? 0
  const targetAmount = pickNumber(w, ['targetAmount', 'target', 'goalAmount'])
  const apiProgress = pickNumber(w, ['goalProgress', 'progress', 'progressPercent', 'progress.percent', 'goalProgress.percent'])
  return {
    id,
    name,
    categoryId: pickString(w, ['categoryId', 'category.id']),
    categoryName: pickString(w, ['category.name', 'categoryName', 'category']),
    accentColor: pickString(w, ['accentColor', 'accentColour', 'color']),
    balance,
    targetAmount: targetAmount && targetAmount > 0 ? targetAmount : null,
    progress: apiProgress ?? (targetAmount && targetAmount > 0 ? Math.min(100, (balance / targetAmount) * 100) : null),
    totalAllocated: pickNumber(w, ['totalAllocated', 'allocatedTotal', 'totals.allocated']),
    totalMovedBack: pickNumber(w, ['totalMovedBack', 'movedBackTotal', 'totalMoved', 'totals.movedBack']),
    rule: readRule(w),
    createdAt: pickString(w, ['createdAt']),
    updatedAt: pickString(w, ['updatedAt', 'lastModified', 'modifiedAt']),
  }
}

export function parseWallets(body: unknown): Wallet[] {
  const list = pickArray(unwrapData(body), ['', 'wallets', 'items', 'data']) ?? []
  return list.flatMap((item) => {
    const wallet = parseWallet(item)
    return wallet ? [wallet] : []
  })
}

function readDirection(item: unknown): WalletTxDirection {
  const raw = (pickString(item, ['direction', 'flow']) ?? '').toLowerCase()
  if (['in', 'credit', 'allocated', 'allocation'].includes(raw)) return 'in'
  if (['out', 'debit', 'moved', 'move', 'withdrawal'].includes(raw)) return 'out'
  const kind = (pickString(item, ['type', 'kind', 'entryType', 'category']) ?? '').toLowerCase()
  if (/(alloc|split|credit)/.test(kind)) return 'in'
  if (/(move|withdraw|debit|transfer_out)/.test(kind)) return 'out'
  return 'unknown'
}

export function parseWalletTransactions(body: unknown, page: number, limit: number): Page<WalletTransaction> {
  const data = unwrapData(body)
  const list = pickArray(data, ['items', 'transactions', 'results', 'rows', 'data', '']) ?? []
  const items = list.flatMap((item, index): WalletTransaction[] => {
    if (!isObject(item)) return []
    const amount = pickNumber(item, ['amount', 'signedAmount', 'amount.value'])
    if (amount === null) return []
    return [
      {
        id: pickString(item, ['id', 'reference']) ?? `${page}-${index}`,
        description: pickString(item, ['description', 'narration', 'title', 'ruleName', 'walletName', 'reference']) ?? 'Wallet transaction',
        walletName: pickString(item, ['walletName', 'wallet.name']),
        type: pickString(item, ['type', 'kind', 'entryType']),
        category: pickString(item, ['category', 'category.name']),
        amount: Math.abs(amount),
        direction: readDirection(item),
        status: pickString(item, ['status']),
        date: pickString(item, ['createdAt', 'date', 'occurredAt', 'completedAt']),
        reference: pickString(item, ['reference']),
      },
    ]
  })
  const meta = isObject(data) ? (data.meta ?? data.pagination ?? data) : {}
  const total = asNumber(isObject(meta) ? (meta.total ?? meta.totalItems ?? meta.count) : null)
  const totalPages = asNumber(isObject(meta) ? (meta.totalPages ?? meta.pages) : null)
  const explicitNext = isObject(meta) && typeof meta.hasNext === 'boolean' ? meta.hasNext : isObject(meta) && typeof meta.hasNextPage === 'boolean' ? meta.hasNextPage : null
  const hasNext = explicitNext ?? (totalPages !== null ? page < totalPages : total !== null ? page * limit < total : items.length === limit)
  return { items, page, hasNext, total }
}
