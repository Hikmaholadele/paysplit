import { UserRound } from 'lucide-react'
import { cn } from '../../../utils/cn'

/** Round profile photo, or initials when there is none. Decorative: the name is shown beside it. */
export function ProfileAvatar({ src, name, className }: { src: string | null; name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand-soft font-medium text-primary', className)} aria-hidden="true">
      {src ? (
        <img src={src} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
      ) : initials ? (
        initials
      ) : (
        <UserRound className="size-1/2" />
      )}
    </span>
  )
}
