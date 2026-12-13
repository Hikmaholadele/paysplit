/**
 * Transaction filters exactly as documented for GET /transactions and
 * GET /transactions/export (Swagger enums). Response bodies have no schema,
 * so list items reuse the dashboard's tolerant reader and the detail view
 * is read in normalise.ts.
 */
import type { Transaction } from '../dashboard/types'

export type { Transaction }
export type { Page } from '../../utils/pagination'

export const TX_TYPES = ['all', 'wallet', 'beneficiary', 'salary'] as const
export type TxType = (typeof TX_TYPES)[number]

export const TX_DIRECTIONS = ['all', 'in', 'out'] as const
export type TxDirection = (typeof TX_DIRECTIONS)[number]

/** No "all" value is documented: an absent status means every status. */
export const TX_STATUSES = ['pending', 'success', 'failed', 'reversed'] as const
export type TxStatus = (typeof TX_STATUSES)[number]

export interface TxFilters {
  type: TxType
  direction: TxDirection
  status: TxStatus | ''
  search: string
  /** YYYY-MM-DD (Lagos), inclusive. */
  from: string
  to: string
}

export const EMPTY_FILTERS: TxFilters = { type: 'all', direction: 'all', status: '', search: '', from: '', to: '' }

export interface Party {
  name: string | null
  /** Already masked for display, e.g. "•••• 6789". */
  account: string | null
  bank: string | null
}

export interface DetailField {
  label: string
  value: string
}

export interface TransactionDetail {
  id: string
  reference: string | null
  description: string
  narration: string | null
  /** Signed kobo: negative for money leaving the salary account. */
  signedAmount: number | null
  currency: string | null
  fee: number | null
  type: string | null
  direction: 'in' | 'out' | 'unknown'
  status: string | null
  date: string | null
  completedAt: string | null
  category: string | null
  source: Party | null
  destination: Party | null
  wallet: { id: string | null; name: string } | null
  beneficiary: { id: string | null; name: string } | null
  ruleName: string | null
  failureReason: string | null
  /** Other scalar fields the API returned, labelled for display. */
  extra: DetailField[]
}
