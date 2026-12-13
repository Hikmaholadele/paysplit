import type { InputHTMLAttributes, ReactNode } from 'react'
import { cn, joinIds } from '../../utils/cn'
import { controlClasses, Field, type FieldProps } from './Field'

export interface TextInputProps extends FieldProps, Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** Icon or text shown inside the start of the input, e.g. "₦". */
  leading?: ReactNode
}

export function TextInput({ label, hint, error, required, hideLabel, id, leading, className, ...props }: TextInputProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} id={id}>
      {(fieldProps) => (
        <div className="relative">
          {leading && (
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-subtle-ink" aria-hidden="true">
              {leading}
            </span>
          )}
          <input
            {...fieldProps}
            {...props}
            aria-describedby={joinIds(fieldProps['aria-describedby'], props['aria-describedby'])}
            className={cn(controlClasses, leading ? 'pl-10' : undefined, className)} />
        </div>
      )}
    </Field>
  )
}
