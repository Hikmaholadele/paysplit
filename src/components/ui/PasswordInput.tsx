import { Eye, EyeOff } from 'lucide-react'
import { useState, type InputHTMLAttributes } from 'react'
import { cn, joinIds } from '../../utils/cn'
import { controlClasses, Field, type FieldProps } from './Field'

export interface PasswordInputProps extends FieldProps, Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {}

/** Password field with a show/hide toggle. */
export function PasswordInput({ label, hint, error, required, hideLabel, id, className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <Field label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} id={id}>
      {(fieldProps) => (
        <div className="relative">
          <input
            {...fieldProps}
            {...props}
            aria-describedby={joinIds(fieldProps['aria-describedby'], props['aria-describedby'])}
            type={visible ? 'text' : 'password'}
            className={cn(controlClasses, 'pr-12', className)}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            aria-controls={fieldProps.id}
            className="absolute inset-y-0 right-1 my-auto grid size-10 place-items-center rounded-control text-muted hover:text-ink"
          >
            {visible ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
          </button>
        </div>
      )}
    </Field>
  )
}
