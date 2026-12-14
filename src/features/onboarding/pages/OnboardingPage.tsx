import { ChevronLeft } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PageHeader } from '../../../components/PageHeader'
import { Card } from '../../../components/ui/Card'
import { Alert, ErrorState, LoadingState, Skeleton } from '../../../components/ui/States'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { useAuth } from '../../auth/authContext'
import { kycApi, setupApi } from '../api'
import { KycStepper } from '../components/KycStepper'
import { KYC_STEPS } from '../stepList'
import { KycStatusPanel, type PanelState } from '../components/KycStatusPanel'
import { ProgressRing } from '../components/ProgressRing'
import { SalaryAccountCard } from '../components/SalaryAccountCard'
import { IdentityStep } from '../steps/IdentityStep'
import { LivenessStep } from '../steps/LivenessStep'
import { ProfileStep } from '../steps/ProfileStep'
import type { KycStatus, KycStepId } from '../types'

const loadStatus = () => kycApi.status()

/** The stacked ID document from the Figma KYC panel, drawn with plain shapes. Decorative. */
function DocumentArt() {
  return (
    <span aria-hidden="true" className="relative mt-2 block h-28 w-24">
      <span className="absolute inset-0 -translate-x-2 translate-y-1 rounded-lg border border-border bg-subtle" />
      <span className="absolute inset-0 -translate-x-1 translate-y-0.5 rounded-lg border border-border bg-surface" />
      <span className="absolute inset-0 flex flex-col items-center gap-1.5 rounded-lg border border-border bg-surface pt-4 shadow-sm">
        <span className="size-5 rounded-full bg-muted" />
        <span className="h-4 w-9 rounded-t-full bg-muted" />
        <span className="mt-1 h-1.5 w-12 rounded-full bg-muted" />
        <span className="h-1.5 w-12 rounded-full bg-muted" />
        <span className="h-1.5 w-12 rounded-full bg-muted" />
      </span>
    </span>
  )
}
const loadCountries = () => kycApi.countries()
const loadProgress = () => setupApi.progress()

const STEP_COPY: Record<KycStepId, { title: string; subtitle: string; description: string }> = {
  profile: {
    title: 'Profile basics',
    subtitle: 'Tell us where you live and the mobile number we can reach you on.',
    description: "We'll use this number for verification and messages about your account.",
  },
  identity: {
    title: 'Select Verification Region',
    subtitle: 'Provide government identification credentials corresponding to your country.',
    description: 'Financial regulations require us to confirm who you are before we handle your salary.',
  },
  liveness: {
    title: 'Biometric liveness',
    subtitle: 'A quick selfie confirms that you are the person on the identity record.',
    description: 'Your selfie is compared with your identity record. It is not saved on this device.',
  },
}

const ORDER: KycStepId[] = ['profile', 'identity', 'liveness']

/** Which result panel to show, or null to show the step form. */
function panelFor(status: KycStatus, retrying: boolean, selfieSubmitted: boolean): PanelState | null {
  if (status.overall === 'approved') return 'approved'
  if (status.overall === 'rejected' && !retrying) return 'rejected'
  if (status.overall === 'pending_review') return 'pending_review'
  // The backend accepted the selfie but has not reported a decision yet:
  // never show this as approved, show it as pending.
  if (selfieSubmitted && (status.currentStep === 'done' || status.currentStep === 'liveness')) return 'pending_review'
  if (status.currentStep === 'done') return 'pending_review'
  return null
}

/**
 * Onboarding and KYC (Task 5). Resumes at the step the backend reports,
 * moves forward only after the backend accepts each step, and shows the
 * result for pending, approved and rejected states.
 */
export function OnboardingPage() {
  useDocumentTitle('Complete KYC')
  const { refresh: refreshAuth } = useAuth()
  const status = useResource(loadStatus)
  const countries = useResource(loadCountries)
  const progress = useResource(loadProgress)

  /** A step the user moved to in this session (e.g. back to profile). */
  const [activeOverride, setActiveOverride] = useState<KycStepId | null>(null)
  const [savedCountry, setSavedCountry] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [selfieSubmitted, setSelfieSubmitted] = useState(false)
  const [notice, setNotice] = useState<string>()
  const stepHeadingRef = useRef<HTMLHeadingElement>(null)

  const data = status.data
  const backendStep = data && data.currentStep !== 'done' ? data.currentStep : null
  const active: KycStepId | null = activeOverride ?? backendStep
  const panel = data ? panelFor(data, retrying, selfieSubmitted) : null

  // Move focus to the new step's heading when the step changes.
  const previousActive = useRef(active)
  useEffect(() => {
    if (previousActive.current !== active && active) stepHeadingRef.current?.focus()
    previousActive.current = active
  }, [active])

  function refreshEverything() {
    status.reload()
    progress.reload()
    void refreshAuth().catch(() => undefined)
  }

  function goTo(step: KycStepId) {
    setNotice(undefined)
    setActiveOverride(step)
  }

  if (status.loading && !data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Complete KYC" />
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <Skeleton className="h-40 lg:h-80" />
          <Card>
            <LoadingState message="Loading your verification progress…" />
          </Card>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Complete KYC" />
        <Card>
          <ErrorState
            title="We could not load your verification progress"
            description={status.error?.status === 0 ? status.error.message : 'Please try again in a moment.'}
            onRetry={status.reload}
          />
        </Card>
      </div>
    )
  }

  const countryCode = savedCountry ?? data.countryCode
  const country = countries.data?.find((c) => c.code === countryCode)
  const stepIndex = active ? ORDER.indexOf(active) : -1
  const percent = progress.data?.percent ?? null

  const stateAlert =
    data.overall === 'action_required' ? (
      <Alert tone="warning" title="Action required">
        {data.reason ?? 'We need a little more from you to finish verification. Please complete the step below.'}
      </Alert>
    ) : data.overall === 'reverification_required' ? (
      <Alert tone="warning" title="Please verify your identity again">
        {data.reason ?? 'Your verification needs to be renewed. Please complete the steps below to keep full access.'}
      </Alert>
    ) : data.overall === 'rejected' && retrying ? (
      <Alert tone="info" title="Try again">
        {data.reason ?? 'Your last attempt was not approved. Check your details carefully and try again.'}
      </Alert>
    ) : null

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Complete KYC"
      />

      <div className="grid gap-3 rounded-[2rem] border border-border bg-surface p-3 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <aside aria-label="Onboarding progress" className="flex flex-col items-center gap-8 rounded-3xl bg-gradient-to-b from-brand-soft to-surface px-6 py-8 text-center">
          <DocumentArt />
          <KycStepper steps={data.steps} active={panel ? null : active} />
          {active && !panel && <p className="max-w-xs text-ink">{STEP_COPY[active].description}</p>}
          <div className="mt-auto flex items-center gap-3">
            {percent !== null ? (
              <>
                <ProgressRing percent={percent} label="Account setup progress" size={48} thickness={5} />
                <p className="text-sm text-muted">
                  <span className="font-medium text-ink">Account setup</span> {percent}% complete
                </p>
              </>
            ) : progress.loading ? (
              <Skeleton className="h-12 w-48" />
            ) : (
              <p className="text-sm text-muted">Setup progress is unavailable right now.</p>
            )}
          </div>
        </aside>

        <div className="flex min-w-0 flex-col rounded-3xl border border-border bg-subtle p-2">
          <div className="flex min-h-12 items-center px-3">
            {active === 'identity' && !panel && data.steps.identity !== 'complete' && (
              <button type="button" onClick={() => goTo('profile')} className="inline-flex items-center gap-2 rounded-control px-1 py-1.5 text-ink hover:text-primary">
                <ChevronLeft className="size-5" aria-hidden="true" />
                Previous
              </button>
            )}
          </div>
          <div className="flex flex-1 flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:p-8 lg:p-12">
            {notice && <Alert tone="success">{notice}</Alert>}

            {panel ? (
              status.loading && selfieSubmitted && panel === 'pending_review' ? (
                <LoadingState message="Checking your verification result…" />
              ) : (
                <KycStatusPanel
                  state={panel}
                  reason={data.reason}
                  onRefresh={refreshEverything}
                  refreshing={status.loading}
                  onTryAgain={
                    panel === 'rejected' && backendStep && data.attemptsRemaining !== 0
                      ? () => {
                          setRetrying(true)
                          setActiveOverride(null)
                        }
                      : undefined
                  }
                >
                  {panel === 'approved' && <SalaryAccountCard />}
                </KycStatusPanel>
              )
            ) : active ? (
              <div className="flex flex-col gap-6">
                {stateAlert}
                <div>
                  <p className="text-sm font-medium text-primary">
                    Step {stepIndex + 1} of {KYC_STEPS.length}
                  </p>
                  <h2 ref={stepHeadingRef} tabIndex={-1} className="mt-1 text-2xl font-medium tracking-tight text-ink focus:outline-none sm:text-3xl">
                    {STEP_COPY[active].title}
                  </h2>
                  <p className="mt-1 text-muted">{STEP_COPY[active].subtitle}</p>
                </div>

                {active === 'profile' && (
                  <ProfileStep
                    countries={countries.data}
                    countriesLoading={countries.loading}
                    countriesFailed={!!countries.error}
                    onRetryCountries={countries.reload}
                    initialCountry={countryCode}
                    initialPhone={data.phoneNumber}
                    onSaved={(next, code) => {
                      setSavedCountry(code)
                      status.setData(next)
                      progress.reload()
                      setNotice('Profile saved.')
                      // Move on even if the response did not include a new currentStep.
                      setActiveOverride(next.currentStep === 'liveness' ? 'liveness' : 'identity')
                    }}
                  />
                )}

                {active === 'identity' && (
                  <IdentityStep
                    country={country}
                    attemptsRemaining={data.attemptsRemaining}
                    onVerified={() => {
                      setNotice('Identity verified. One last step.')
                      setActiveOverride('liveness')
                      status.reload()
                      progress.reload()
                    }}
                  />
                )}

                {active === 'liveness' && (
                  <LivenessStep
                    onSubmitted={() => {
                      setNotice(undefined)
                      setSelfieSubmitted(true)
                      setRetrying(false)
                      setActiveOverride(null)
                      refreshEverything()
                    }}
                    onIdentityIncomplete={() => {
                      setNotice(undefined)
                      setActiveOverride('identity')
                      status.reload()
                    }}
                  />
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
