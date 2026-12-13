import { isObject, pickArray, pickNumber, pickString, unwrapData } from '../../utils/json'
import { toPage, type Page } from '../../utils/pagination'
import type { DestinationType, RuleMethod, SplitRule } from './types'

/*
 * Readers for split rule responses. Documented in Swagger:
 * - GET /split-rules: "List rules in priority order".
 * - POST /split-rules: 201 { rule, onboarding }.
 * Field names beyond the request DTOs are assumptions, read tolerantly.
 */

function readDestinationType(value: string | null): DestinationType | null {
  const raw = (value ?? '').toLowerCase()
  if (raw.includes('wallet')) return 'wallet'
  if (raw.includes('beneficiar')) return 'beneficiary'
  return null
}

function readMethod(value: string | null): RuleMethod | null {
  const raw = (value ?? '').toLowerCase()
  if (raw.startsWith('percent')) return 'percentage'
  if (raw.startsWith('fix') || raw === 'amount') return 'fixed'
  return null
}

export function parseRule(body: unknown): SplitRule | null {
  const data = unwrapData(body)
  const r = isObject(data) && isObject(data.rule) ? data.rule : data
  if (!isObject(r)) return null
  const id = pickString(r, ['id'])
  const name = pickString(r, ['name', 'ruleName'])
  if (!id || !name) return null
  const walletId = pickString(r, ['walletId', 'wallet.id'])
  const beneficiaryId = pickString(r, ['beneficiaryId', 'beneficiary.id'])
  const destinationType =
    readDestinationType(pickString(r, ['destinationType', 'destination.type'])) ?? (walletId ? 'wallet' : beneficiaryId ? 'beneficiary' : null)
  return {
    id,
    name,
    priority: pickNumber(r, ['priority']),
    destinationType,
    destinationId: (destinationType === 'beneficiary' ? beneficiaryId : walletId) ?? walletId ?? beneficiaryId ?? pickString(r, ['destinationId', 'destination.id']),
    destinationName: pickString(r, [
      'destinationName',
      'destination.name',
      'destination.accountName',
      'wallet.name',
      'beneficiary.accountName',
      'beneficiary.name',
    ]),
    method: readMethod(pickString(r, ['method', 'allocationMethod', 'allocationType'])),
    value: pickNumber(r, ['value', 'allocationValue']),
    status: pickString(r, ['status']),
    allocatedThisMonth: pickNumber(r, ['allocatedThisMonth', 'thisMonthAllocated', 'allocated.thisMonth', 'monthToDate']),
    totalAllocated: pickNumber(r, ['totalAllocated', 'allocatedTotal']),
    lastRunAt: pickString(r, ['lastRunAt', 'lastAppliedAt', 'lastExecutedAt']),
    createdAt: pickString(r, ['createdAt']),
    updatedAt: pickString(r, ['updatedAt']),
  }
}

/** Priority 1 first; rules without a priority last. Stable for equal priorities. */
export function byPriority(a: SplitRule, b: SplitRule): number {
  return (a.priority ?? Number.MAX_SAFE_INTEGER) - (b.priority ?? Number.MAX_SAFE_INTEGER)
}

export function parseRulePage(body: unknown, page: number, limit: number): Page<SplitRule> {
  const data = unwrapData(body)
  const list = pickArray(data, ['items', 'rules', 'results', 'rows', 'data', '']) ?? []
  const items = list.flatMap((item) => {
    const rule = parseRule(item)
    return rule ? [rule] : []
  })
  return toPage(data, [...items].sort(byPriority), page, limit)
}
