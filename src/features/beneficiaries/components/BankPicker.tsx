import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Select } from '../../../components/ui/Select'
import { Alert } from '../../../components/ui/States'
import { TextInput } from '../../../components/ui/TextInput'
import type { Bank } from '../types'

interface Props {
  banks: Bank[] | undefined
  loadError: string | null
  onRetry: () => void
  value: string
  onChange: (code: string) => void
  error?: string
  disabled?: boolean
}

/**
 * Bank choice from GET /banks. A search box narrows the native select, which
 * keeps keyboard and screen reader support. The value is the bank code the
 * API returned; no bank identifiers are hardcoded.
 */
export function BankPicker({ banks, loadError, onRetry, value, onChange, error, disabled }: Props) {
  const [query, setQuery] = useState('')

  const options = useMemo(() => {
    const term = query.trim().toLowerCase()
    const list = banks ?? []
    const matches = term ? list.filter((bank) => bank.name.toLowerCase().includes(term)) : list
    // Keep the chosen bank in the list even when the search hides it.
    const selected = list.find((bank) => bank.code === value)
    const withSelected = selected && !matches.includes(selected) ? [selected, ...matches] : matches
    return withSelected.map((bank) => ({ value: bank.code, label: bank.name }))
  }, [banks, query, value])

  if (loadError && !banks) {
    return (
      <Alert
        tone="error"
        title="Banks could not be loaded"
        action={
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        }
      >
        {loadError} You need to choose a bank to add a beneficiary.
      </Alert>
    )
  }

  const count = banks ? options.length : null

  return (
    <div className="flex flex-col gap-2">
      <TextInput
        label="Search banks"
        type="search"
        leading={<Search className="size-4" />}
        placeholder="Type a bank name"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        disabled={!banks || disabled}
        autoComplete="off"
        hint={count !== null && query.trim() ? `${count} ${count === 1 ? 'bank matches' : 'banks match'}` : undefined}
      />
      <Select
        label="Bank"
        required
        placeholder={!banks ? 'Loading banks…' : options.length ? 'Select a bank' : 'No bank matches your search'}
        disabled={!banks || disabled}
        options={options}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        error={error}
      />
    </div>
  )
}
