import { formatNaira } from '../../utils/money'
import type { LinkedRule } from './types'

/** "20% of salary", "₦50,000.00", or null when the rule has no value. */
export function ruleValue(rule: LinkedRule): string | null {
  if (rule.value === null) return null
  const method = (rule.method ?? '').toLowerCase()
  if (method.includes('percent')) return `${rule.value}% of salary`
  if (method.includes('fix') || method.includes('amount')) return formatNaira(rule.value)
  return String(rule.value)
}
