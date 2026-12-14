import { cn } from '../../utils/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'link'
export type ButtonSize = 'sm' | 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 rounded-control font-medium transition-colors disabled:cursor-not-allowed'

const variants: Record<ButtonVariant, string> = {
  // Style Guide "Inactive": Blue 50 fill with blue text.
  primary: 'bg-primary text-white hover:bg-primary-hover disabled:bg-primary-soft disabled:text-primary',
  secondary: 'border border-border-strong bg-surface text-ink hover:bg-subtle disabled:opacity-50',
  // Style Guide "Outline": blue text, blue border.
  outline: 'border border-primary bg-surface text-primary hover:bg-primary-soft disabled:opacity-50',
  ghost: 'text-muted hover:bg-subtle hover:text-ink disabled:opacity-50',
  danger: 'bg-coral text-white hover:bg-coral-hover disabled:opacity-50',
  link: 'text-primary underline-offset-4 hover:underline disabled:opacity-50',
}

// Every size keeps at least a 40px touch target (WCAG 2.5.8 asks for 24px).
const sizes: Record<ButtonSize, string> = {
  sm: 'h-10 px-4 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-base',
}

export interface ButtonStyleOptions {
  variant?: ButtonVariant
  size?: ButtonSize
  fullWidth?: boolean
  className?: string
}

/** Button classes, for styling a router <Link> or <a> as a button. */
export function buttonClasses({ variant = 'primary', size = 'md', fullWidth, className }: ButtonStyleOptions = {}) {
  return cn(base, variants[variant], variant !== 'link' && sizes[size], fullWidth && 'w-full', className)
}
