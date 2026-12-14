import { isoDate, lagosToday } from '../dashboard/dates'
import { EMPTY_FILTERS, TX_DIRECTIONS, TX_STATUSES, TX_TYPES, type TxDirection, type TxFilters, type TxStatus, type TxType } from './types'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const oneOf = <T extends string>(values: readonly T[], value: string | null, fallback: T): T =>
  value !== null && (values as readonly string[]).includes(value) ? (value as T) : fallback

/** A real calendar date in YYYY-MM-DD form. */
export function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

export function lagosTodayIso(now: Date = new Date()): string {
  const t = lagosToday(now)
  return isoDate(t.year, t.month, t.day)
}

/** Reads filters and page from the URL; unknown values fall back to defaults. */
export function readFilters(params: URLSearchParams): { filters: TxFilters; page: number } {
  const date = (key: string) => {
    const value = params.get(key) ?? ''
    return isValidDate(value) ? value : ''
  }
  const page = Number(params.get('page'))
  return {
    filters: {
      type: oneOf<TxType>(TX_TYPES, params.get('type'), 'all'),
      direction: oneOf<TxDirection>(TX_DIRECTIONS, params.get('direction'), 'all'),
      status: oneOf<TxStatus | ''>(TX_STATUSES, params.get('status'), ''),
      search: (params.get('search') ?? '').slice(0, 100),
      from: date('from'),
      to: date('to'),
    },
    page: Number.isInteger(page) && page > 1 ? page : 1,
  }
}

/** URL search params for filters and page, leaving out defaults. */
export function writeFilters(filters: TxFilters, page = 1): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.type !== 'all') params.set('type', filters.type)
  if (filters.direction !== 'all') params.set('direction', filters.direction)
  if (filters.status) params.set('status', filters.status)
  if (filters.search.trim()) params.set('search', filters.search.trim())
  if (filters.from) params.set('from', filters.from)
  if (filters.to) params.set('to', filters.to)
  if (page > 1) params.set('page', String(page))
  return params
}

/** Query for GET /transactions and /transactions/export: only documented keys, defaults included where documented. */
export function toQuery(filters: TxFilters): Record<string, string> {
  const query: Record<string, string> = { type: filters.type, direction: filters.direction }
  if (filters.status) query.status = filters.status
  if (filters.search.trim()) query.search = filters.search.trim()
  if (filters.from) query.from = filters.from
  if (filters.to) query.to = filters.to
  return query
}

export function hasActiveFilters(filters: TxFilters): boolean {
  return (Object.keys(EMPTY_FILTERS) as (keyof TxFilters)[]).some((key) => (key === 'search' ? filters.search.trim() !== '' : filters[key] !== EMPTY_FILTERS[key]))
}

/** Problems with a date range, keyed by field. */
export function dateRangeErrors(from: string, to: string, today = lagosTodayIso()): { from?: string; to?: string } {
  const errors: { from?: string; to?: string } = {}
  if (from && !isValidDate(from)) errors.from = 'Enter a valid start date.'
  else if (from && from > today) errors.from = 'The start date cannot be in the future.'
  if (to && !isValidDate(to)) errors.to = 'Enter a valid end date.'
  else if (from && to && isValidDate(from) && to < from) errors.to = 'The end date must be on or after the start date.'
  return errors
}

/** Type tabs for the history panel (documented values of `type`). */
export const TYPE_TABS: { value: TxType; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'beneficiary', label: 'Beneficiary' },
  { value: 'salary', label: 'Salary' },
]
