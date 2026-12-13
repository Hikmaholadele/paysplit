import { Button } from './Button'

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

/** Previous / Next pager. Hidden when there is only one page. */
export function Pagination({ label, page, hasNext, total, pageSize, loading, onChange }: Props) {
  if (page <= 1 && !hasNext) return null
  return (
    <nav aria-label={label} className="flex items-center justify-between gap-3 text-sm">
      <Button variant="secondary" size="sm" disabled={page === 1 || loading} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span className="text-muted" aria-live="polite">
        Page {page}
        {total !== null ? ` of ${Math.max(1, Math.ceil(total / pageSize))}` : ''}
      </span>
      <Button variant="secondary" size="sm" disabled={!hasNext || loading} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </nav>
  )
}
