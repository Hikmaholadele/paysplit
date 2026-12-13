import { LoaderCircle } from 'lucide-react'
import { cn } from '../../utils/cn'

/** Decorative spinner. Pair it with visible or screen-reader text. */
export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle className={cn('size-5 animate-spin', className)} aria-hidden="true" />
}
