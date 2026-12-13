import type { Beneficiary } from './types'

/** "•••• 5678", or null when the API did not send the account number. */
export function maskedAccount(beneficiary: Pick<Beneficiary, 'accountLast4'>): string | null {
  return beneficiary.accountLast4 ? `•••• ${beneficiary.accountLast4}` : null
}

/** "Funke Adebayo" -> "FA". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?'
}

export const isPaused = (b: Pick<Beneficiary, 'status'>) => b.status?.toLowerCase() === 'paused'
export const isActive = (b: Pick<Beneficiary, 'status'>) => b.status?.toLowerCase() === 'active'

export const NARRATION_MAX = 100
