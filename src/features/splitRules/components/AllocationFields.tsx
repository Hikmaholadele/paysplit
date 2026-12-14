import { useId } from 'react'
import { TextInput } from '../../../components/ui/TextInput'
import { cn } from '../../../utils/cn'
import type { RuleMethod } from '../types'

interface Props {
  method: RuleMethod
  onMethodChange: (method: RuleMethod) => void
  value: string
  onValueChange: (value: string) => void
  error?: string
  disabled?: boolean
}

/**
 * "Allocation Method & Value" from the Figma rule form: a segmented
 * Fixed amount / Percentage switch above one value field. Fixed amounts are
 * naira (sent as kobo); percentages allow up to two decimals.
 */
export function AllocationFields({ method, onMethodChange, value, onValueChange, error, disabled }: Props) {
  const name = useId()
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium text-label">
        Allocation method &amp; value <span className="text-danger" aria-hidden="true">*</span>
      </legend>
      <div className="inline-flex self-start rounded-control bg-subtle p-1">
        {([
          ['fixed', 'Fixed amount (₦)'],
          ['percentage', 'Percentage (%)'],
        ] as const).map(([v, label]) => (
          <label
            key={v}
            className={cn(
              'relative cursor-pointer rounded-lg px-3 py-2 text-sm has-focus-visible:outline-2 has-focus-visible:outline-primary',
              method === v ? 'bg-border font-medium text-ink' : 'text-muted hover:text-ink',
            )}
          >
            <input
              type="radio"
              name={name}
              value={v}
              checked={method === v}
              disabled={disabled}
              onChange={() => {
                onMethodChange(v)
                onValueChange('')
              }}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
            {label}
          </label>
        ))}
      </div>
      <TextInput
        key={method}
        label={method === 'fixed' ? 'Amount' : 'Percentage'}
        hideLabel
        required
        inputMode="decimal"
        leading={method === 'fixed' ? '₦' : '%'}
        placeholder={method === 'fixed' ? 'e.g. 30,000' : 'e.g. 10 or 12.5'}
        value={value}
        disabled={disabled}
        onChange={(event) => onValueChange(event.target.value)}
        error={error}
        hint={method === 'fixed' ? 'Amount in naira, up to two decimals.' : 'More than 0 and up to 100, with up to two decimals.'}
      />
    </fieldset>
  )
}
