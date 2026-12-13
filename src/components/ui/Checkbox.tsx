import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../utils/cn'

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode
}

export function Checkbox({ label, id, className, ...props }: CheckboxProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <label htmlFor={inputId} className={cn('inline-flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-label', className)}>
      <input
        id={inputId}
        type="checkbox"
        className="size-5 shrink-0 cursor-pointer rounded border-border-strong accent-primary"
        {...props}
      />
      {label}
    </label>
  )
}
