import { useRef, type KeyboardEvent } from 'react'
import { cn } from '../../utils/cn'

export interface TabItem<T extends string> {
  value: T
  label: string
}

interface TabsProps<T extends string> {
  items: TabItem<T>[]
  value: T
  onChange: (value: T) => void
  /** Accessible name for the group, e.g. "Filter rules by status". */
  label: string
  /** id of the element whose content these tabs control, if any. */
  controls?: string
  className?: string
}

/**
 * Segmented tabs (as in the designs' "All / Active / Paused" filters).
 * Keyboard: arrow keys, Home and End move and select.
 */
export function Tabs<T extends string>({ items, value, onChange, label, controls, className }: TabsProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = items.length - 1
    const next =
      event.key === 'ArrowRight' ? (index === last ? 0 : index + 1)
      : event.key === 'ArrowLeft' ? (index === 0 ? last : index - 1)
      : event.key === 'Home' ? 0
      : event.key === 'End' ? last
      : null
    if (next === null) return
    event.preventDefault()
    onChange(items[next].value)
    refs.current[next]?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn('inline-flex max-w-full gap-1 overflow-x-auto rounded-control border border-border bg-subtle p-1', className)}
    >
      {items.map((item, index) => {
        const selected = item.value === value
        return (
          <button
            key={item.value}
            ref={(el) => {
              refs.current[index] = el
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={controls}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              'min-h-9 whitespace-nowrap rounded-lg px-3.5 text-sm transition-colors',
              selected ? 'border border-border bg-surface font-medium text-ink shadow-xs' : 'text-muted hover:text-ink',
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
