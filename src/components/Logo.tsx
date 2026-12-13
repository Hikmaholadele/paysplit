import { Split } from 'lucide-react'
import { cn } from '../utils/cn'

/** PaySplit mark and wordmark. Use `inverted` on dark backgrounds. */
export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-lg font-semibold', inverted ? 'text-white' : 'text-ink')}>
      <span className="grid size-8 place-items-center rounded-lg bg-brand text-white">
        <Split className="size-4" aria-hidden="true" />
      </span>
      PaySplit
    </span>
  )
}
