import { formatNaira } from '../../utils/money'
import { cn } from '../../utils/cn'

interface AmountProps {
  /** Amount in kobo, as returned by the API. Negative means money out. */
  kobo: number
  /** Show a +/− sign and colour: green for money in, coral for money out. */
  signed?: boolean
  /** Colour for money out: coral (transfers) or primary blue (wallet allocations, as in the Web Design). */
  outTone?: 'coral' | 'primary'
  className?: string
}

/** Formats a kobo amount as naira, optionally coloured by direction. */
export function Amount({ kobo, signed = false, outTone = 'coral', className }: AmountProps) {
  const formatted = formatNaira(Math.abs(kobo))
  if (!signed || kobo === 0) {
    return <span className={cn('whitespace-nowrap tabular-nums', className)}>{formatted}</span>
  }
  const incoming = kobo > 0
  return (
    <span className={cn('whitespace-nowrap tabular-nums font-medium', incoming ? 'text-positive' : outTone === 'primary' ? 'text-primary' : 'text-coral', className)}>
      <span aria-hidden="true">{incoming ? '+' : '−'}</span>
      <span className="sr-only">{incoming ? 'Received ' : 'Sent '}</span>
      {formatted}
    </span>
  )
}
