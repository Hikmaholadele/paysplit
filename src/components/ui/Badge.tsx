import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

type Tone = 'success' | 'danger' | 'neutral' | 'info'

const tones: Record<Tone, string> = {
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-slate-100 text-muted',
  info: 'bg-primary-soft text-sky-700',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone])}>
      {children}
    </span>
  )
}
