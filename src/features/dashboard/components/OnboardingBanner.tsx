import { CircleCheck, ChevronDown, UserRoundCheck } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { cn } from '../../../utils/cn'
import { ProgressRing } from '../../onboarding/components/ProgressRing'

export type ChecklistState = 'done' | 'review' | 'todo'

interface Props {
  percent: number | null
  kyc: ChecklistState
  setup: ChecklistState
  onStartSetup: () => void
}

/**
 * "Complete Onboarding" banner and checklist popover from the Figma
 * new-user dashboard. Progress comes from the API's onboarding percent;
 * each item's state comes from GET /kyc/status, GET /setup/income and the
 * split rules summary. Nothing is marked done on the client's say-so.
 */
export function OnboardingBanner({ percent, kyc, setup, onStartSetup }: Props) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const wrapper = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={wrapper} className="relative">
      <section
        aria-label="Complete onboarding"
        className="flex flex-col gap-4 rounded-2xl border border-brand/30 bg-gradient-to-r from-brand-soft to-canvas p-4 sm:flex-row sm:items-center"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface text-primary shadow-xs" aria-hidden="true">
          <UserRoundCheck className="size-5" />
        </span>
        <div className="flex-1 text-sm">
          <h2 className="font-medium text-ink">Complete Onboarding</h2>
          <p className="text-muted">Verify your account to unlock splitting and get a dedicated account number.</p>
        </div>
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
        >
          Complete Onboarding
          <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
        </button>
      </section>

      {open && (
        <div
          id={panelId}
          className="absolute right-0 z-30 mt-2 w-full max-w-sm rounded-3xl border border-border bg-subtle p-2 shadow-xl sm:w-[26rem] sm:max-w-none"
        >
          <p className="px-3 pt-1.5 pb-2.5 text-ink">Complete Onboarding</p>
          <div className="rounded-2xl border border-border bg-surface">
            <div className="flex items-center gap-4 border-b border-border p-5">
              <div className="flex-1">
                <h3 className="text-2xl font-medium leading-tight tracking-tight text-ink">Complete your account setup</h3>
                <p className="mt-2 text-xs text-muted">Verify your account to unlock splitting and get a dedicated account number.</p>
              </div>
              {percent !== null && <ProgressRing percent={percent} label="Account setup progress" size={112} thickness={22} tone="soft" />}
            </div>
            <ul className="flex flex-col gap-3 p-4">
              <Item title="Signup Account" description="Create your PaySplit account" state="done" />
              <Item
                title="Complete KYC"
                description="Verify using a government-issued ID"
                state={kyc}
                action={
                  <Link to="/onboarding" className={startClasses}>
                    Start<span className="sr-only"> KYC</span>
                  </Link>
                }
              />
              <Item
                title="Setup Checklist"
                description="Add salary source and set your first rule."
                state={setup}
                action={
                  <button
                    type="button"
                    className={startClasses}
                    onClick={() => {
                      setOpen(false)
                      onStartSetup()
                    }}
                  >
                    Start<span className="sr-only"> setup checklist</span>
                  </button>
                }
              />
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

const startClasses = 'inline-flex min-h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-white hover:bg-primary-hover'

function Item({ title, description, state, action }: { title: string; description: string; state: ChecklistState; action?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-border p-4">
      <div className="flex-1">
        <p className="text-lg text-ink">{title}</p>
        <p className="text-sm text-muted">{description}</p>
      </div>
      {state === 'done' ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1.5 text-sm text-muted">
          <CircleCheck className="size-4 text-success" aria-hidden="true" />
          Done
        </span>
      ) : state === 'review' ? (
        <span className="rounded-full bg-warning-soft px-3 py-1.5 text-sm text-warning">In review</span>
      ) : (
        action
      )}
    </li>
  )
}
