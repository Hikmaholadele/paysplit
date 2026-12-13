import { Split } from 'lucide-react'

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-lg font-semibold text-ink">
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-white">
        <Split className="size-4" aria-hidden="true" />
      </span>
      PaySplit
    </span>
  )
}
