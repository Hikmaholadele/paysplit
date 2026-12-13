import { WalletCards } from 'lucide-react'
import { cn } from '../../../utils/cn'
import { swatch } from '../colours'

/** Coloured tile with the wallet icon. Decorative. */
export function WalletIcon({ colour, size = 'md' }: { colour: string | null; size?: 'md' | 'lg' }) {
  return (
    <span
      aria-hidden="true"
      className={cn('grid shrink-0 place-items-center rounded-full text-white', size === 'lg' ? 'size-14' : 'size-10')}
      style={{ backgroundColor: swatch(colour) }}
    >
      <WalletCards className={size === 'lg' ? 'size-6' : 'size-5'} />
    </span>
  )
}
