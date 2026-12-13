import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../utils/cn'

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name, required because the button has no visible text. */
  label: string
  icon: ReactNode
  tone?: 'default' | 'danger'
}

/** Square icon-only button with a 40px touch target. */
export function IconButton({ label, icon, tone = 'default', className, type = 'button', ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-control transition-colors disabled:opacity-50',
        tone === 'danger' ? 'text-coral hover:bg-danger-soft' : 'text-muted hover:bg-subtle hover:text-ink',
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  )
}
