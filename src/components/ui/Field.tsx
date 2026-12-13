import { CircleAlert } from 'lucide-react'
import { useId, type ReactNode } from 'react'

export interface FieldProps {
  label: string
  /** Helper text shown under the control. */
  hint?: ReactNode
  /** Error message. When set, the control is marked invalid. */
  error?: string
  required?: boolean
  /** Hide the label visually but keep it for screen readers. */
  hideLabel?: boolean
}

interface FieldRenderProps {
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: true
  required?: boolean
}

/**
 * Wraps a form control with a label, hint and error, and wires up the
 * ids and ARIA attributes. The child is a render function receiving the
 * props to spread on the control.
 */
export function Field({
  label,
  hint,
  error,
  required,
  hideLabel,
  id: givenId,
  children,
}: FieldProps & { id?: string; children: (props: FieldRenderProps) => ReactNode }) {
  const autoId = useId()
  const id = givenId ?? autoId
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-sm font-medium text-label'}>
        {label}
        {required && (
          <span className="text-danger" aria-hidden="true">
            {' '}*
          </span>
        )}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined, required })}
      {error && (
        <p id={errorId} className="flex items-center gap-1.5 text-sm text-danger">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="text-sm text-subtle-ink">
          {hint}
        </p>
      )}
    </div>
  )
}

/** Shared classes for text-like controls (inputs, selects). */
export const controlClasses =
  'h-12 w-full rounded-control border border-border-strong bg-surface px-3.5 text-base text-ink transition-colors ' +
  'hover:border-muted disabled:cursor-not-allowed disabled:bg-subtle disabled:text-subtle-ink ' +
  'aria-invalid:border-danger'
