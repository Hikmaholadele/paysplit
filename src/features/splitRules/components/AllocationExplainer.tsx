import { Info } from 'lucide-react'
import { formatNaira } from '../../../utils/money'
import { formatPercent } from '../format'
import type { RuleMethod } from '../types'

/**
 * Plain-language summary of an allocation. It states only what the API
 * documents: rules run by priority, and rules that do not fit are skipped.
 * The base for percentages is described differently in the PRD and the API,
 * so it is not stated here.
 */
export function AllocationExplainer({ method, value, destinationName }: { method: RuleMethod; value: number; destinationName: string }) {
  return (
    <div className="flex gap-2 rounded-control bg-brand-soft px-3 py-2.5 text-sm text-ink" aria-live="polite">
      <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
      <p>
        {method === 'fixed' ? (
          <>
            Each time your salary is split, <strong>{formatNaira(value)}</strong> goes to <strong>{destinationName}</strong>.
          </>
        ) : (
          <>
            Each time your salary is split, <strong>{formatPercent(value)}</strong> goes to <strong>{destinationName}</strong>. PaySplit works out the naira amount when the split runs.
          </>
        )}{' '}
        Rules run in priority order, and a rule that does not fit the remaining balance is skipped.
      </p>
    </div>
  )
}
