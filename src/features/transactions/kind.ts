export type TxKind = 'wallet' | 'beneficiary' | 'salary' | 'other'

/** Kind of a transaction from its documented type, falling back to its direction. */
export function txKind(type: string | null, direction: 'in' | 'out' | 'unknown'): TxKind {
  const t = (type ?? '').toLowerCase()
  if (t.includes('wallet') || t.includes('allocation') || t.includes('move')) return 'wallet'
  if (t.includes('beneficiary') || t.includes('transfer') || t.includes('payout')) return 'beneficiary'
  if (t.includes('salary') || t.includes('credit') || direction === 'in') return 'salary'
  return 'other'
}
