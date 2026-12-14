import { useId } from 'react'
import { cn } from '../utils/cn'

/**
 * PaySplit mark and wordmark, redrawn from the design's logo: a blue
 * rounded octagon split by a diagonal line, then "Paysplit".
 * Use `inverted` on dark backgrounds.
 */
export function Logo({ inverted = false }: { inverted?: boolean }) {
  const maskId = useId()
  return (
    <span className={cn('inline-flex items-center gap-2 text-lg font-medium', inverted ? 'text-white' : 'text-ink')}>
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
        <defs>
          <mask id={maskId}>
            <rect width="32" height="32" fill="#fff" />
            <path d="M7 25 L25 7" stroke="#000" strokeWidth="2.2" strokeLinecap="round" />
          </mask>
        </defs>
        <path
          d="M11 3.5h10l7.5 7.5v10L21 28.5H11L3.5 21V11z"
          fill="var(--color-brand)"
          stroke="var(--color-brand)"
          strokeWidth="3"
          strokeLinejoin="round"
          mask={`url(#${maskId})`}
        />
        <path d="M2.5 29.5 L6 26 M26 6 L29.5 2.5" stroke="var(--color-brand)" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      Paysplit
    </span>
  )
}
