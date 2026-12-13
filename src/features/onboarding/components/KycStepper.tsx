import { Check, CircleAlert } from 'lucide-react'
import { cn } from '../../../utils/cn'
import { KYC_STEPS } from '../stepList'
import type { KycStepId, KycStepState } from '../types'


interface KycStepperProps {
  steps: Record<KycStepId, KycStepState>
  /** The step on screen. */
  active: KycStepId | null
}

const stateText: Record<KycStepState, string> = {
  complete: 'Completed',
  failed: 'Needs attention',
  pending: 'In review',
  open: 'Not started',
}

/**
 * Three-step progress list: vertical on large screens, a compact row on
 * small screens. Steps are not links: users move forward only by
 * completing the current step.
 */
export function KycStepper({ steps, active }: KycStepperProps) {
  return (
    <ol aria-label="Verification steps" className="grid grid-cols-3 gap-2 lg:grid-cols-1 lg:gap-0">
      {KYC_STEPS.map((step, index) => {
        const state = steps[step.id]
        const isActive = active === step.id
        const isLast = index === KYC_STEPS.length - 1
        return (
          <li
            key={step.id}
            aria-current={isActive ? 'step' : undefined}
            className="relative flex flex-col items-center gap-2 text-center lg:flex-row lg:items-start lg:gap-3 lg:pb-7 lg:text-left"
          >
            {!isLast && (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute left-[calc(50%+1.25rem)] top-4 hidden h-0.5 w-[calc(100%-2rem)] sm:block lg:left-4 lg:top-9 lg:h-[calc(100%-2.75rem)] lg:w-0.5',
                  state === 'complete' ? 'bg-success' : 'bg-border',
                )}
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                'relative grid size-8 shrink-0 place-items-center rounded-full border-2 text-sm font-semibold',
                state === 'complete' && 'border-success bg-success text-white',
                state === 'failed' && 'border-danger bg-danger-soft text-danger',
                state !== 'complete' && state !== 'failed' && isActive && 'border-primary bg-primary text-white',
                state !== 'complete' && state !== 'failed' && !isActive && 'border-border-strong bg-surface text-muted',
              )}
            >
              {state === 'complete' ? <Check className="size-4" /> : state === 'failed' ? <CircleAlert className="size-4" /> : index + 1}
            </span>
            <span className="min-w-0">
              <span className={cn('block text-xs font-medium sm:text-sm', isActive ? 'text-ink' : 'text-muted')}>{step.title}</span>
              <span className="hidden text-sm text-subtle-ink lg:block">{step.detail}</span>
              <span className="sr-only">
                {`, step ${index + 1} of ${KYC_STEPS.length}, ${stateText[state]}`}
                {isActive ? ', current step' : ''}
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
