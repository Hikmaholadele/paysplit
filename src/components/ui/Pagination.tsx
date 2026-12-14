import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../../utils/cn'

interface Props {
  /** Names the navigation landmark, e.g. "Beneficiaries pages". */
  label: string
  page: number
  hasNext: boolean
  /** Total items, when the API reports it. */
  total: number | null
  pageSize: number
  loading?: boolean
  onChange: (page: number) => void
}

/** Page numbers to show: 1 2 3 4 5 … 10, keeping the current page visible. */
function pageList(page: number, pages: number): Array<number | 'gap'> {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const out: Array<number | 'gap'> = []
  const start = page <= 4 ? 1 : Math.min(page - 2, pages - 5)
  const end = page <= 4 ? 5 : Math.min(page + 2, pages - 1)
  if (start > 1) out.push(1, 'gap')
  for (let n = start; n <= end; n += 1) out.push(n)
  if (end < pages - 1) out.push('gap')
  out.push(pages)
  return out
}

type Entry = { kind: 'page'; n: number; mobile: boolean } | { kind: 'gap'; key: string; mobile: boolean; desktop: boolean }

/**
 * Merges the desktop list with a compact phone list (first, current, last)
 * so one set of buttons serves both: below `sm` the other numbers are hidden
 * and an ellipsis stands in for each hidden run.
 */
function entries(page: number, pages: number | null): Entry[] {
  if (pages === null) return [{ kind: 'page', n: page, mobile: true }]
  const compact = pages <= 5 ? null : new Set([1, page, pages])
  const out: Entry[] = []
  let mobileGap = false
  pageList(page, pages).forEach((item, index) => {
    if (item === 'gap') {
      out.push({ kind: 'gap', key: `gap-${index}`, mobile: !mobileGap, desktop: true })
      mobileGap = true
    } else if (!compact || compact.has(item)) {
      out.push({ kind: 'page', n: item, mobile: true })
      mobileGap = false
    } else {
      if (!mobileGap) out.push({ kind: 'gap', key: `mgap-${index}`, mobile: true, desktop: false })
      mobileGap = true
      out.push({ kind: 'page', n: item, mobile: false })
    }
  })
  return out
}

const arrow =
  'grid size-9 place-items-center rounded-full text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:text-gray-300 disabled:hover:bg-transparent'

/**
 * Numbered pager from the Web Design tables (‹ 1 2 3 4 5 … 10 ›). Without a
 * total from the API it shows the current page and the arrows only.
 * Hidden when there is only one page.
 */
export function Pagination({ label, page, hasNext, total, pageSize, loading, onChange }: Props) {
  if (page <= 1 && !hasNext) return null
  const pages = total !== null ? Math.max(1, Math.ceil(total / pageSize)) : null
  const items = entries(page, pages)
  return (
    <nav aria-label={label} className="flex items-center gap-1 text-sm">
      <button type="button" className={arrow} disabled={page === 1 || loading} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="size-4" aria-hidden="true" />
        <span className="sr-only">Previous</span>
      </button>
      <ul className="flex items-center gap-1">
        {items.map((entry) =>
          entry.kind === 'gap' ? (
            <li
              key={entry.key}
              aria-hidden="true"
              className={cn('px-1 text-muted', !entry.mobile && 'hidden sm:list-item', !entry.desktop && 'sm:hidden')}
            >
              …
            </li>
          ) : (
            <li key={entry.n} className={cn(!entry.mobile && 'hidden sm:list-item')}>
              <button
                type="button"
                aria-label={`Page ${entry.n}${pages !== null ? ` of ${pages}` : ''}`}
                aria-current={entry.n === page ? 'page' : undefined}
                disabled={loading}
                onClick={() => entry.n !== page && onChange(entry.n)}
                className={cn(
                  'grid size-9 place-items-center rounded-full tabular-nums',
                  entry.n === page ? 'bg-ink font-medium text-white' : 'text-ink hover:bg-subtle',
                )}
              >
                {entry.n}
              </button>
            </li>
          ),
        )}
      </ul>
      <button type="button" className={arrow} disabled={!hasNext || loading} onClick={() => onChange(page + 1)}>
        <ChevronRight className="size-4" aria-hidden="true" />
        <span className="sr-only">Next</span>
      </button>
    </nav>
  )
}
