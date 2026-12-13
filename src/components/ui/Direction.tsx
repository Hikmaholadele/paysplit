import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { cn } from '../../utils/cn'
import { formatNaira } from '../../utils/money'

export type FlowDirection = 'in' | 'out' | 'unknown'

/** "+₦5,000.00" in green or "−₦5,000.00" in coral, with the direction spelled out for screen readers. */
export function SignedAmount({ amount, direction }: { amount: number; direction: FlowDirection }) {
  if (direction === 'unknown') return <span className="whitespace-nowrap tabular-nums">{formatNaira(amount)}</span>
  const incoming = direction === 'in'
  return (
    <span className={cn('whitespace-nowrap font-medium tabular-nums', incoming ? 'text-positive' : 'text-coral')}>
      <span aria-hidden="true">{incoming ? '+' : '−'}</span>
      <span className="sr-only">{incoming ? 'Money in ' : 'Money out '}</span>
      {formatNaira(amount)}
    </span>
  )
}

/** Decorative arrow in a circle for money in / money out rows. */
export function DirectionIcon({ direction }: { direction: FlowDirection }) {
  const incoming = direction === 'in'
  return (
    <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-full', incoming ? 'bg-success-soft text-positive' : 'bg-danger-soft text-coral')}>
      {incoming ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
    </span>
  )
}
