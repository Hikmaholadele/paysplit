import { RotateCcw, Search } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Select } from '../../../components/ui/Select'
import { Tabs } from '../../../components/ui/Tabs'
import { TextInput } from '../../../components/ui/TextInput'
import { dateRangeErrors, hasActiveFilters, lagosTodayIso } from '../filters'
import { EMPTY_FILTERS, type TxDirection, type TxFilters, type TxStatus, type TxType } from '../types'

interface Props {
  filters: TxFilters
  /** Search text as typed (debounced into filters by the page). */
  query: string
  onQueryChange: (value: string) => void
  /** Changes to apply on top of the latest filters (so quick successive changes never overwrite each other). */
  onChange: (changes: Partial<TxFilters>) => void
}

const TYPE_TABS: { value: TxType; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'beneficiary', label: 'Beneficiary' },
  { value: 'salary', label: 'Salary' },
]

/** Search, type tabs, direction and status, and a Lagos date range. Only documented values are offered. */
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
    <div className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="lg:w-96">
          <TextInput
            label="Search transactions"
            hideLabel
            type="search"
            leading={<Search className="size-4" />}
            placeholder="Reference, name, narration or category"
            value={query}
            maxLength={100}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </div>
        <Tabs items={TYPE_TABS} value={filters.type} onChange={(type) => onChange({ type })} label="Transaction type" className="self-start overflow-x-auto" />
      </div>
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
            { value: 'success', label: 'Successful' },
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
