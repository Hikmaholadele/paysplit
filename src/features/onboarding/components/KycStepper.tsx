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
 * Three-step progress list in the Figma KYC panel style: a check mark
 * above each step name, centred, stacked on large screens and in a row on
 * small ones. Steps are not links: users move forward only by completing
 * the current step.
 */
export function KycStepper({ steps, active }: KycStepperProps) {
  return (
    <ol aria-label="Verification steps" className="grid w-full grid-cols-3 gap-2 lg:grid-cols-1 lg:gap-6">
      {KYC_STEPS.map((step, index) => {
        const state = steps[step.id]
        const isActive = active === step.id
        return (
          <li key={step.id} aria-current={isActive ? 'step' : undefined} className="flex flex-col items-center gap-2 text-center">
            <span
              aria-hidden="true"
              className={cn(
                'grid size-6 shrink-0 place-items-center rounded-full border-2',
                state === 'failed' && 'border-danger bg-danger-soft text-danger',
                state === 'complete' && !isActive && 'border-ink bg-ink text-white',
                isActive && state !== 'failed' && 'border-brand bg-brand text-white',
                state !== 'complete' && state !== 'failed' && !isActive && 'border-subtle-ink text-subtle-ink',
              )}
            >
              {state === 'failed' ? <CircleAlert className="size-3.5" /> : <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <span className={cn('block text-sm lg:text-xl', isActive ? 'text-primary' : 'text-muted')}>{step.title}</span>
            <span className="sr-only">
              {`, step ${index + 1} of ${KYC_STEPS.length}, ${stateText[state]}`}
              {isActive ? ', current step' : ''}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
