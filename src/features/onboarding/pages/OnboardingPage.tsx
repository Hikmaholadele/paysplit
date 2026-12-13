import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PageHeader } from '../../../components/PageHeader'
import { Button } from '../../../components/ui/Button'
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
const loadCountries = () => kycApi.countries()
const loadProgress = () => setupApi.progress()

const STEP_COPY: Record<KycStepId, { title: string; description: string }> = {
  profile: {
    title: 'Profile basics',
    description: 'Tell us where you live and the mobile number we can reach you on.',
  },
  identity: {
    title: 'Identity verification',
    description: 'Financial regulations require us to confirm who you are before we handle your salary.',
  },
  liveness: {
    title: 'Biometric liveness',
    description: 'A quick selfie confirms that you are the person on the identity record.',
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
        description="Verify your identity to unlock salary splits, transfers and your salary account."
      />

      <div className="grid items-start gap-6 lg:grid-cols-[18rem_1fr]">
        <aside aria-label="Onboarding progress" className="flex flex-col gap-5 rounded-card border border-border bg-surface p-5">
          <KycStepper steps={data.steps} active={panel ? null : active} />
          <div className="flex items-center gap-4 border-t border-border pt-5">
            {percent !== null ? (
              <>
                <ProgressRing percent={percent} label="Account setup progress" />
                <div className="text-sm">
                  <p className="font-medium text-ink">Account setup</p>
                  <p className="text-muted">{percent}% complete</p>
                </div>
              </>
            ) : progress.loading ? (
              <Skeleton className="h-16 w-full" />
            ) : (
              <p className="text-sm text-muted">Setup progress is unavailable right now.</p>
            )}
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          {notice && (
            <Alert tone="success">{notice}</Alert>
          )}

          {panel ? (
            status.loading && selfieSubmitted && panel === 'pending_review' ? (
              <Card>
                <LoadingState message="Checking your verification result…" />
              </Card>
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
            <>
              {stateAlert}
              <Card className="flex flex-col gap-6">
                <div>
                  <p className="text-sm font-medium text-primary">
                    Step {stepIndex + 1} of {KYC_STEPS.length}
                  </p>
                  <h2 ref={stepHeadingRef} tabIndex={-1} className="mt-1 text-xl font-semibold text-ink focus:outline-none">
                    {STEP_COPY[active].title}
                  </h2>
                  <p className="mt-1 text-sm text-muted">{STEP_COPY[active].description}</p>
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
                    previousAction={
                      data.steps.identity !== 'complete' ? (
                        <Button
                          variant="secondary"
                          size="lg"
                          leftIcon={<ArrowLeft className="size-4" aria-hidden="true" />}
                          onClick={() => goTo('profile')}
                        >
                          Previous
                        </Button>
                      ) : undefined
                    }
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
              </Card>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
