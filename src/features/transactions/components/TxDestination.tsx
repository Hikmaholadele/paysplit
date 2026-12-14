import { ArrowDownLeft, CircleDollarSign, Send } from 'lucide-react'
import { cn } from '../../../utils/cn'
import type { TxKind } from '../kind'

const styles: Record<TxKind, string> = {
  wallet: 'bg-brand-soft text-primary',
  beneficiary: 'bg-danger-soft text-coral',
  salary: 'bg-success-soft text-positive',
  other: 'bg-subtle text-muted',
}

/** Small decorative icon before the destination name, coloured by kind as in the Web Design tables. */
export function TxKindIcon({ kind, size = 'sm' }: { kind: TxKind; size?: 'sm' | 'md' }) {
  const Icon = kind === 'beneficiary' ? Send : kind === 'salary' ? ArrowDownLeft : CircleDollarSign
  return (
    <span aria-hidden="true" className={cn('grid shrink-0 place-items-center rounded-full', size === 'md' ? 'size-9' : 'size-6', styles[kind])}>
      <Icon className={size === 'md' ? 'size-4' : 'size-3.5'} />
    </span>
  )
}

/** Grey category pill used in the Web Design tables. */
export function CategoryPill({ children }: { children: string }) {
  return <span className="inline-block whitespace-nowrap rounded-lg border border-border bg-subtle px-2.5 py-1 text-xs text-ink">{children}</span>
}
