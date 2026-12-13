import { formatNaira } from '../../utils/money'
import { PRIORITY_MAX, PRIORITY_MIN, type RuleMethod, type SplitRule } from './types'

/** "12.5%" with at most two decimals. */
export function formatPercent(value: number): string {
  return `${Number(value.toFixed(2))}%`
}

/** "₦30,000.00" or "12.5%", or null when the API sent no value. */
export function allocationLabel(rule: Pick<SplitRule, 'method' | 'value'>): string | null {
  if (rule.value === null) return null
  if (rule.method === 'percentage') return formatPercent(rule.value)
  if (rule.method === 'fixed') return formatNaira(rule.value)
  return String(rule.value)
}

export const methodLabel = (method: RuleMethod | null): string =>
  method === 'percentage' ? 'Percentage' : method === 'fixed' ? 'Fixed amount' : 'Not specified'

export const destinationTypeLabel = (type: string | null): string =>
  type === 'wallet' ? 'Wallet' : type === 'beneficiary' ? 'Beneficiary' : 'Destination'

export const isRulePaused = (rule: Pick<SplitRule, 'status'>) => rule.status?.toLowerCase() === 'paused'
export const isRuleActive = (rule: Pick<SplitRule, 'status'>) => rule.status?.toLowerCase() === 'active'

export function destinationPath(rule: Pick<SplitRule, 'destinationType' | 'destinationId'>): string | null {
  if (!rule.destinationId) return null
  if (rule.destinationType === 'wallet') return `/destinations/wallets/${encodeURIComponent(rule.destinationId)}`
  if (rule.destinationType === 'beneficiary') return `/destinations/beneficiaries/${encodeURIComponent(rule.destinationId)}`
  return null
}

/** Whole number from 1 to 100, or an error message. */
export function validatePriority(input: string): { value: number | null; error?: string } {
  const trimmed = input.trim()
  if (!trimmed) return { value: null, error: 'Enter a priority.' }
  if (!/^\d+$/.test(trimmed)) return { value: null, error: `Use a whole number from ${PRIORITY_MIN} to ${PRIORITY_MAX}.` }
  const value = Number(trimmed)
  if (value < PRIORITY_MIN || value > PRIORITY_MAX) return { value: null, error: `Use a whole number from ${PRIORITY_MIN} to ${PRIORITY_MAX}.` }
  return { value }
}

/**
 * Allocation value for the API: fixed naira input -> kobo (more than ₦0);
 * percentage -> more than 0 and at most 100, up to two decimals.
 */
export function validateAllocation(method: RuleMethod, input: string): { value: number | null; error?: string } {
  const trimmed = input.trim().replace(/[₦,\s%]/g, '')
  if (!trimmed) return { value: null, error: method === 'fixed' ? 'Enter an amount.' : 'Enter a percentage.' }
  if (method === 'fixed') {
    if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return { value: null, error: 'Enter an amount in naira with up to two decimals, for example 30000 or 30,000.50.' }
    const [naira, kobo = ''] = trimmed.split('.')
    const value = Number(naira) * 100 + Number(kobo.padEnd(2, '0'))
    if (value <= 0) return { value: null, error: 'The amount must be more than ₦0.' }
    if (!Number.isSafeInteger(value)) return { value: null, error: 'This amount is too large.' }
    return { value }
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return { value: null, error: 'Enter a percentage with up to two decimals, for example 10 or 12.5.' }
  const value = Number(trimmed)
  if (value <= 0 || value > 100) return { value: null, error: 'The percentage must be more than 0 and at most 100.' }
  return { value }
}

/** Kobo or percent back to an input string for editing. */
export function valueToInput(method: RuleMethod | null, value: number | null): string {
  if (value === null) return ''
  if (method === 'fixed') {
    const naira = Math.floor(value / 100)
    const rest = value % 100
    return rest ? `${naira}.${String(rest).padStart(2, '0')}` : String(naira)
  }
  return String(Number(value.toFixed(2)))
}
