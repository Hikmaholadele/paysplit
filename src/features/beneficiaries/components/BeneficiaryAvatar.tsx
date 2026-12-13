import { cn } from '../../../utils/cn'
import { initials } from '../format'

/** Initials in a circle; decorative, the name is always shown next to it. */
export function BeneficiaryAvatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-primary-soft font-semibold text-primary',
        size === 'lg' ? 'size-14 text-lg' : 'size-10 text-sm',
      )}
    >
      {initials(name)}
    </span>
  )
}
