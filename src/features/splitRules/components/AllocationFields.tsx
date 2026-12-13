import { TextInput } from '../../../components/ui/TextInput'
import type { RuleMethod } from '../types'

interface Props {
  method: RuleMethod
  onMethodChange: (method: RuleMethod) => void
  value: string
  onValueChange: (value: string) => void
  error?: string
  disabled?: boolean
}

/** Fixed amount (naira, sent as kobo) or percentage (up to two decimals). */
export function AllocationFields({ method, onMethodChange, value, onValueChange, error, disabled }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <fieldset>
        <legend className="text-sm font-medium text-label">Allocation method</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {([
            ['fixed', 'Fixed amount (₦)'],
            ['percentage', 'Percentage (%)'],
          ] as const).map(([v, label]) => (
            <label key={v} className="flex cursor-pointer items-center gap-3 rounded-control border border-border-strong p-3 text-sm font-medium text-ink has-checked:border-primary has-checked:bg-primary-soft">
              <input
                type="radio"
                name="allocation-method"
                value={v}
                checked={method === v}
                disabled={disabled}
                onChange={() => {
                  onMethodChange(v)
                  onValueChange('')
                }}
                className="size-4 accent-primary"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <TextInput
        key={method}
        label={method === 'fixed' ? 'Amount' : 'Percentage'}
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
    </div>
  )
}
