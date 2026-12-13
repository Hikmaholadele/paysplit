import { asNumber, isObject } from './json'

export interface Page<T> {
  items: T[]
  page: number
  /** Whether another page exists, from meta or inferred from a full page. */
  hasNext: boolean
  total: number | null
}

/**
 * Builds a Page from a list response whose pagination fields are not
 * documented. Reads total / totalPages / hasNext from `meta`, `pagination`
 * or the body itself; with none of them, a full page means "maybe more".
 */
export function toPage<T>(body: unknown, items: T[], page: number, limit: number): Page<T> {
  const meta = isObject(body) ? (body.meta ?? body.pagination ?? body) : {}
  const read = (keys: string[]) => (isObject(meta) ? keys.map((k) => asNumber(meta[k])).find((v) => v !== null) ?? null : null)
  const total = read(['total', 'totalItems', 'count', 'totalCount'])
  const totalPages = read(['totalPages', 'pages', 'pageCount'])
  const explicitNext = isObject(meta) ? [meta.hasNext, meta.hasNextPage].find((v) => typeof v === 'boolean') : undefined
  const hasNext =
    typeof explicitNext === 'boolean' ? explicitNext : totalPages !== null ? page < totalPages : total !== null ? page * limit < total : items.length === limit
  return { items, page, hasNext, total }
}
