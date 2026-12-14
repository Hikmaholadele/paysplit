import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Select } from '../../../components/ui/Select'
import { TextInput } from '../../../components/ui/TextInput'
import { dateRangeErrors, hasActiveFilters, lagosTodayIso } from '../filters'
import { EMPTY_FILTERS, type TxDirection, type TxFilters, type TxStatus } from '../types'

interface Props {
  filters: TxFilters
  /** Search text as typed (debounced into filters by the page). */
  query: string
  onQueryChange: (value: string) => void
  /** Changes to apply on top of the latest filters (so quick successive changes never overwrite each other). */
  onChange: (changes: Partial<TxFilters>) => void
}


/** Extra filters (direction, status, Lagos date range) behind the "Filters" button. Search and type tabs sit in the panel header. Only documented values are offered. */
export function TransactionFiltersBar({ filters, query, onQueryChange, onChange }: Props) {
  // Dates are kept as typed and applied only when the range is valid.
  const [from, setFrom] = useState(filters.from)
  const [to, setTo] = useState(filters.to)
  const [synced, setSynced] = useState({ from: filters.from, to: filters.to })
  if (synced.from !== filters.from || synced.to !== filters.to) {
    setSynced({ from: filters.from, to: filters.to })
    setFrom(filters.from)
    setTo(filters.to)
  }
  const today = lagosTodayIso()
  const errors = dateRangeErrors(from, to, today)

  function applyDates(nextFrom: string, nextTo: string) {
    setFrom(nextFrom)
    setTo(nextTo)
    const e = dateRangeErrors(nextFrom, nextTo, today)
    if (!e.from && !e.to && (nextFrom !== filters.from || nextTo !== filters.to)) onChange({ from: nextFrom, to: nextTo })
  }

  const active = hasActiveFilters(filters) || query.trim() !== '' || from !== filters.from || to !== filters.to

  return (
    <div id="more-filters" className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-start">
        <Select
          label="Direction"
          value={filters.direction}
          onChange={(event) => onChange({ direction: event.target.value as TxDirection })}
          options={[
            { value: 'all', label: 'Money in and out' },
            { value: 'in', label: 'Money in' },
            { value: 'out', label: 'Money out' },
          ]}
        />
        <Select
          label="Status"
          value={filters.status}
          onChange={(event) => onChange({ status: event.target.value as TxStatus | '' })}
          options={[
            { value: '', label: 'All statuses' },
            { value: 'pending', label: 'Pending' },
            { value: 'success', label: 'Success' },
            { value: 'failed', label: 'Failed' },
            { value: 'reversed', label: 'Reversed' },
          ]}
        />
        <TextInput label="From" type="date" max={to && to < today ? to : today} value={from} onChange={(event) => applyDates(event.target.value, to)} error={errors.from} />
        <TextInput label="To" type="date" min={from || undefined} value={to} onChange={(event) => applyDates(from, event.target.value)} error={errors.to} />
        <div className="flex sm:col-span-2 lg:col-span-1 lg:pt-7">
          <Button
            variant="secondary"
            leftIcon={<RotateCcw className="size-4" aria-hidden="true" />}
            disabled={!active}
            onClick={() => {
              setFrom('')
              setTo('')
              onQueryChange('')
              onChange(EMPTY_FILTERS)
            }}
          >
            Clear filters
          </Button>
        </div>
      </div>
      <p className="text-xs text-subtle-ink">Dates are in Lagos time (WAT) and include both the start and end day.</p>
    </div>
  )
}
