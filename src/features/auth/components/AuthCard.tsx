import { Split } from 'lucide-react'
import type { ReactNode } from 'react'

interface AuthCardProps {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  /** Content under a divider, e.g. "Don't have an account? Create one". */
  footer?: ReactNode
}

/** Header, body and footer layout shared by every auth screen. */
export function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <div>
      <div className="flex flex-col items-center text-center">
        <span className="mb-4 grid size-11 place-items-center rounded-xl bg-ink text-white" aria-hidden="true">
          <Split className="size-5" />
        </span>
        <h1 className="text-2xl font-medium text-ink">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
      </div>
      <div className="mt-6">{children}</div>
      {footer && <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted">{footer}</div>}
    </div>
  )
}
