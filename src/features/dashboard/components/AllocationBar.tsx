import type { AllocationSegment } from '../types'
import { naira } from '../format'

const fallbackColours = ['bg-primary', 'bg-coral', 'bg-positive', 'bg-warning', 'bg-brand']

/**
 * Stacked allocation bar with a legend, from GET /split-rules/summary.
 * The bar is decorative; the legend carries the same figures as text.
 */
export function AllocationBar({ segments, baseline }: { segments: AllocationSegment[]; baseline: number | null }) {
  const segmentPercent = (amount: number | null, percent: number | null) => percent ?? (amount !== null && baseline ? (amount / baseline) * 100 : 0)
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-border" aria-hidden="true">
        {segments.map((s, i) => (
          <span
            key={`${s.label}-${i}`}
            className={s.colour ? undefined : fallbackColours[i % fallbackColours.length]}
            style={{ width: `${Math.max(0, Math.min(100, segmentPercent(s.amount, s.percent)))}%`, backgroundColor: s.colour ?? undefined }}
          />
        ))}
      </div>
      <ul className="mt-3 grid gap-2 text-sm" aria-label="Allocation by rule">
        {segments.map((s, i) => (
          <li key={`${s.label}-${i}`} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className={`size-2.5 shrink-0 rounded-full ${s.colour ? '' : fallbackColours[i % fallbackColours.length]}`}
                style={{ backgroundColor: s.colour ?? undefined }}
              />
              <span className="truncate text-ink">{s.label}</span>
            </span>
            <span className="shrink-0 text-muted tabular-nums">
              {s.amount !== null ? naira(s.amount) : null}
              {s.percent !== null ? `${s.amount !== null ? ' · ' : ''}${Math.round(s.percent)}%` : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
