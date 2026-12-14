import { ChevronDown } from 'lucide-react'
import type { SelectHTMLAttributes } from 'react'
import { cn } from '../../utils/cn'
import { controlClasses, Field, type FieldProps } from './Field'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps extends FieldProps, Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  options: SelectOption[]
  /** Optional first, empty option such as "Select a bank". */
  placeholder?: string
}

/** Native select, styled to match text inputs. */
export function Select({ label, hint, error, required, hideLabel, id, options, placeholder, className, ...props }: SelectProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} id={id}>
      {(fieldProps) => (
        <div className="relative">
          <select {...fieldProps} {...props} className={cn(controlClasses, 'appearance-none pr-10', className)}>
            {placeholder !== undefined && <option value="">{placeholder}</option>}
            {options.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute inset-y-0 right-3.5 my-auto size-5 text-muted"
            aria-hidden="true"
          />
        </div>
      )}
    </Field>
  )
}
