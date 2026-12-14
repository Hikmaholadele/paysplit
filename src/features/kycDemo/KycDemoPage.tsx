import { FlaskConical, Glasses, Lightbulb, RotateCcw, ScanFace, Sun, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Logo } from '../../components/Logo'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Select } from '../../components/ui/Select'
import { Alert } from '../../components/ui/States'
import { Tabs } from '../../components/ui/Tabs'
import { TextInput } from '../../components/ui/TextInput'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { KycStepper } from '../onboarding/components/KycStepper'
import { ProgressRing } from '../onboarding/components/ProgressRing'
import type { KycStepState } from '../onboarding/types'
import { DEMO_BANNER_TEXT, DEMO_PERSON, DEMO_SCENARIOS, type DemoScenario } from './demoData'
import { createKycSimulator, type DemoStep, type SimulatedFailure } from './simulatedKyc'

/**
 * Development-only KYC demonstration (see README, "KYC demo mode").
 *
 * Isolation rules, checked by tests/e2e/kyc-demo.cjs:
 * - Rendered outside the auth provider: no session, token or user is read or written.
 * - Uses only display components and the in-browser simulator; it never
 *   imports the API client or the real KYC service, so no request is made.
 * - State lives in this component only: nothing is saved in storage, and
 *   nothing here can change the real KYC status that the app reads from
 *   GET /kyc/status.
 */

type Phase = DemoStep | 'complete'

const ORDER: DemoStep[] = ['profile', 'identity', 'liveness']

const STEP_COPY: Record<DemoStep, { title: string; subtitle: string }> = {
  profile: { title: 'Profile basics', subtitle: 'Country and mobile number. Fictional values are filled in for the demo.' },
  identity: { title: 'Identity verification', subtitle: 'BVN or NIN. The demo uses a fictional, all-zero number that is never sent anywhere.' },
  liveness: { title: 'Biometric liveness', subtitle: 'A selfie check. The demo uses a simulated capture; your camera is not opened.' },
}

const PROGRESS: Record<Phase, number> = { profile: 10, identity: 40, liveness: 70, complete: 100 }

function DemoBanner() {
  return (
    <div role="note" aria-label="Demo mode" className="sticky top-0 z-40 border-b-2 border-warning bg-warning-soft">
      <p className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5 text-sm font-medium text-warning sm:px-8">
        <FlaskConical className="size-4 shrink-0" aria-hidden="true" />
        {DEMO_BANNER_TEXT}
      </p>
    </div>
  )
}

function SimulatedTag() {
  return (
    <span className="inline-flex items-center rounded-full border border-warning bg-warning-soft px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-warning">
      Simulated
    </span>
  )
}

export function KycDemoPage() {
  useDocumentTitle('KYC demo (simulated)')
  const [scenario, setScenario] = useState<DemoScenario>('success')
  // A new simulator per run, so attempt counts reset with the demo.
  const [simulator, setSimulator] = useState(() => createKycSimulator('success'))
  const [phase, setPhase] = useState<Phase>('profile')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<SimulatedFailure>()
  const [notice, setNotice] = useState<string>()
  const [method, setMethod] = useState<'nin' | 'bvn'>('nin')
  const [captured, setCaptured] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [phase])

  const steps: Record<DemoStep, KycStepState> = {
    profile: 'open',
    identity: 'open',
    liveness: 'open',
  }
  const index = phase === 'complete' ? ORDER.length : ORDER.indexOf(phase)
  ORDER.forEach((id, i) => {
    if (i < index) steps[id] = 'complete'
  })
  if (failure && phase !== 'complete') steps[phase] = 'failed'

  function restart(nextScenario = scenario) {
    setScenario(nextScenario)
    setSimulator(createKycSimulator(nextScenario))
    setPhase('profile')
    setBusy(false)
    setFailure(undefined)
    setNotice(undefined)
    setMethod('nin')
    setCaptured(false)
  }

  async function attempt(run: () => Promise<{ ok: true } | { ok: false; failure: SimulatedFailure }>, next: Phase, successNotice?: string) {
    setBusy(true)
    setFailure(undefined)
    setNotice(undefined)
    const result = await run()
    setBusy(false)
    if (!result.ok) {
      setFailure(result.failure)
      if (phase === 'liveness') setCaptured(false)
      return
    }
    setNotice(successNotice)
    setPhase(next)
  }

  return (
    <div className="min-h-dvh bg-canvas">
      <DemoBanner />
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-8">
        <span className="flex items-center gap-3">
          <Logo />
          <SimulatedTag />
        </span>
        <div className="w-full sm:w-80">
          <Select
            label="Demo outcome"
            hint="Changing it restarts the demo."
            value={scenario}
            options={DEMO_SCENARIOS}
            onChange={(event) => restart(event.target.value as DemoScenario)}
          />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-12 sm:px-8">
        <h1 className="text-2xl font-medium tracking-tight text-ink sm:text-3xl">Complete KYC: demo walkthrough</h1>
        <p className="mt-1 max-w-3xl text-muted">
          This page shows the PaySplit KYC journey with simulated results. It does not verify anyone, does not sign you in,
          and does not change any real PaySplit account.
        </p>

        <div className="mt-6 grid gap-3 rounded-[2rem] border border-border bg-surface p-3 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <aside aria-label="Demo progress" className="flex flex-col items-center gap-8 rounded-3xl bg-gradient-to-b from-brand-soft to-surface px-6 py-8 text-center">
            <KycStepper steps={steps} active={phase === 'complete' ? null : phase} />
            <div className="mt-auto flex items-center gap-3">
              <ProgressRing percent={PROGRESS[phase]} label="Simulated demo progress" size={48} thickness={5} />
              <p className="text-sm text-muted">
                <span className="font-medium text-ink">Demo progress</span> (simulated)
              </p>
            </div>
          </aside>

          <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:p-8 lg:p-12" aria-labelledby="demo-step-heading">
            {phase === 'complete' ? (
              <CompletePanel headingRef={headingRef} onRestart={() => restart()} />
            ) : (
              <>
                {notice && <Alert tone="success">{notice}</Alert>}
                {failure && (
                  <Alert tone="error" title={failure.title}>
                    {failure.message}
                  </Alert>
                )}
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium text-primary">
                    Step {index + 1} of {ORDER.length} <SimulatedTag />
                  </p>
                  <h2 id="demo-step-heading" ref={headingRef} tabIndex={-1} className="mt-1 text-2xl font-medium tracking-tight text-ink focus:outline-none sm:text-3xl">
                    {STEP_COPY[phase].title}
                  </h2>
                  <p className="mt-1 text-muted">{STEP_COPY[phase].subtitle}</p>
                </div>

                {phase === 'profile' && (
                  <StepForm
                    busy={busy}
                    submitLabel="Save profile (simulated)"
                    onSubmit={() => attempt(simulator.saveProfile, 'identity', 'Simulated: profile saved.')}
                  >
                    <TextInput label="Full name (fictional)" value={DEMO_PERSON.fullName} readOnly />
                    <TextInput label="Country (fictional)" value={DEMO_PERSON.country} readOnly />
                    <TextInput label="Mobile number (fictional)" value={DEMO_PERSON.phone} readOnly />
                  </StepForm>
                )}

                {phase === 'identity' && (
                  <StepForm
                    busy={busy}
                    submitLabel={`Verify ${method === 'nin' ? 'NIN' : 'BVN'} (simulated)`}
                    onSubmit={() => attempt(simulator.verifyIdentity, 'liveness', 'Simulated: identity check passed. One last step.')}
                  >
                    <Tabs
                      items={[
                        { value: 'nin', label: 'National ID (NIN)' },
                        { value: 'bvn', label: 'Bank Verification Number (BVN)' },
                      ]}
                      value={method}
                      onChange={setMethod}
                      label="Identity number type (demo)"
                      className="self-start"
                    />
                    <TextInput
                      label={`${method === 'nin' ? 'NIN' : 'BVN'} (fictional demo number)`}
                      value={DEMO_PERSON.idNumber}
                      readOnly
                      hint="Read-only. Real identity numbers cannot be entered in the demo."
                      className="tracking-widest tabular-nums"
                    />
                  </StepForm>
                )}

                {phase === 'liveness' && (
                  <LivenessDemo
                    busy={busy}
                    captured={captured}
                    onCapture={() => {
                      setFailure(undefined)
                      setCaptured(true)
                    }}
                    onRetake={() => setCaptured(false)}
                    onSubmit={() => attempt(simulator.submitSelfie, 'complete')}
                  />
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}

function StepForm({ busy, submitLabel, onSubmit, children }: { busy: boolean; submitLabel: string; onSubmit: () => void; children: ReactNode }) {
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        if (!busy) onSubmit()
      }}
    >
      {children}
      <div className="flex justify-end border-t border-border pt-5">
        <Button type="submit" size="lg" loading={busy}>
          {busy ? 'Simulating…' : submitLabel}
        </Button>
      </div>
    </form>
  )
}

const TIPS: Array<{ icon: ReactNode; text: string }> = [
  { icon: <Sun className="size-4" />, text: 'Find good, even light.' },
  { icon: <ScanFace className="size-4" />, text: 'Look straight at the camera with your whole face in the frame.' },
  { icon: <Glasses className="size-4" />, text: 'Remove sunglasses, hats and face coverings.' },
  { icon: <Lightbulb className="size-4" />, text: 'In the real flow, photos of a screen or a printed picture fail.' },
]

function LivenessDemo({
  busy,
  captured,
  onCapture,
  onRetake,
  onSubmit,
}: {
  busy: boolean
  captured: boolean
  onCapture: () => void
  onRetake: () => void
  onSubmit: () => void
}) {
  return (
    <div className="flex flex-col gap-5">
      <ul className="grid gap-3 sm:grid-cols-2">
        {TIPS.map((tip) => (
          <li key={tip.text} className="flex gap-3 rounded-card border border-border p-3 text-sm text-ink">
            <span className="mt-0.5 text-primary" aria-hidden="true">
              {tip.icon}
            </span>
            {tip.text}
          </li>
        ))}
      </ul>
      <figure className="relative mx-auto grid aspect-[4/3] w-full max-w-md place-items-center overflow-hidden rounded-panel bg-ink">
        <span aria-hidden="true" className="absolute inset-x-[18%] inset-y-[12%] rounded-[50%] border-4 border-white/80" />
        <ScanFace className={captured ? 'size-24 text-white' : 'size-24 text-white/40'} aria-hidden="true" />
        <figcaption className="absolute inset-x-0 bottom-0 bg-black/60 px-3 py-2 text-center text-sm text-white">
          {captured ? 'Simulated capture ready. No real photo was taken.' : 'Simulated camera. Your camera is not used in the demo.'}
        </figcaption>
      </figure>
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
        {captured ? (
          <>
            <Button variant="secondary" size="lg" disabled={busy} leftIcon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={onRetake}>
              Retake
            </Button>
            <Button size="lg" loading={busy} onClick={onSubmit}>
              {busy ? 'Simulating…' : 'Submit selfie (simulated)'}
            </Button>
          </>
        ) : (
          <Button size="lg" className="sm:ml-auto" onClick={onCapture}>
            Take simulated shot
          </Button>
        )}
      </div>
    </div>
  )
}

function CompletePanel({ headingRef, onRestart }: { headingRef: RefObject<HTMLHeadingElement | null>; onRestart: () => void }) {
  return (
    <Card className="flex flex-col items-center gap-4 py-10 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-warning-soft text-warning" aria-hidden="true">
        <FlaskConical className="size-7" />
      </span>
      <SimulatedTag />
      <h2 id="demo-step-heading" ref={headingRef} tabIndex={-1} className="text-xl font-semibold text-ink focus:outline-none">
        Simulated verification complete
      </h2>
      <p className="max-w-md text-muted">
        All three steps finished in the demo. This was a simulation: no identity was checked, nothing was sent to PaySplit, and
        no account was verified.
      </p>
      <Alert tone="warning" className="max-w-md text-left" title="Your real PaySplit account is not verified">
        Real KYC status comes only from the PaySplit API. Salary splits, transfers and other money features stay locked until a
        real verification is approved.
      </Alert>
      <p className="flex items-center gap-2 text-sm text-muted">
        <TriangleAlert className="size-4 text-warning" aria-hidden="true" />
        Demo state is not saved. Reloading the page starts again.
      </p>
      <Button variant="secondary" onClick={onRestart} leftIcon={<RotateCcw className="size-4" aria-hidden="true" />}>
        Restart demo
      </Button>
    </Card>
  )
}
