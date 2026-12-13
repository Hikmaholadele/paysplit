import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { buttonClasses, type ButtonStyleOptions } from './buttonStyles'
import { Spinner } from './Spinner'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, Omit<ButtonStyleOptions, 'className'> {
  /** Shows a spinner, disables the button and announces the busy state. */
  loading?: boolean
  leftIcon?: ReactNode
}

export function Button({
  variant,
  size,
  fullWidth,
  loading = false,
  leftIcon,
  className,
  type = 'button',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, fullWidth, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner className="size-4" /> : leftIcon}
      {children}
    </button>
  )
}
