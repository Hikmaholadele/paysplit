import { BriefcaseBusiness, GraduationCap, HeartPulse, House, PiggyBank, Plane, ShoppingBag, WalletCards, type LucideIcon } from 'lucide-react'
import { createElement } from 'react'
import { cn } from '../../../utils/cn'
import { swatch } from '../colours'

/** Category icon, as on the Web Design wallet cards (plane for Vacation, pulse for Emergency, bag for Investment). */
function iconFor(category: string | null | undefined): LucideIcon {
  const c = (category ?? '').toLowerCase()
  if (c.includes('vacation') || c.includes('travel') || c.includes('trip')) return Plane
  if (c.includes('emergency') || c.includes('health')) return HeartPulse
  if (c.includes('invest')) return ShoppingBag
  if (c.includes('saving')) return PiggyBank
  if (c.includes('educat') || c.includes('school')) return GraduationCap
  if (c.includes('rent') || c.includes('house') || c.includes('home')) return House
  if (c.includes('business') || c.includes('work')) return BriefcaseBusiness
  return WalletCards
}

/** Rounded square tile in the wallet's accent colour with its category icon. Decorative. */
export function WalletIcon({ colour, category, size = 'md' }: { colour: string | null; category?: string | null; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      aria-hidden="true"
      className={cn('grid shrink-0 place-items-center text-white', size === 'lg' ? 'size-14 rounded-xl' : size === 'sm' ? 'size-8 rounded-lg' : 'size-12 rounded-xl')}
      style={{ backgroundColor: swatch(colour) }}
    >
      {createElement(iconFor(category), { className: size === 'lg' ? 'size-7' : size === 'sm' ? 'size-4' : 'size-6' })}
    </span>
  )
}
