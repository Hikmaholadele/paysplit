import { Link } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Alert } from '../../../components/ui/States'
import type { ApiError } from '../../../types/api'
import { ProgressRing } from '../../onboarding/components/ProgressRing'
import type { KycStatus } from '../../onboarding/types'

interface Props {
  kyc: KycStatus | undefined
  error: ApiError | null
  onRetry: () => void
  onboardingPercent: number | null
}

const continueLink = (label: string) => (
  <Link to="/onboarding" className={buttonClasses({ size: 'sm' })}>
    {label}
  </Link>
)

/**
 * Onboarding and KYC awareness (GET /kyc/status). Shows the next action for
 * every state other than approved; nothing is shown as unlocked until the
 * backend reports approval.
 */
export function VerificationBanner({ kyc, error, onRetry, onboardingPercent }: Props) {
  if (error && !kyc) {
    return (
      <Alert
        tone="warning"
        title="We could not check your verification status"
        action={
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        }
      >
        Some features may be locked until we can confirm it.
      </Alert>
    )
  }
  if (!kyc) return null

  switch (kyc.overall) {
    case 'approved':
      if (onboardingPercent === null || onboardingPercent >= 100) return null
      return (
        <div className="flex items-center gap-4 rounded-card border border-border bg-surface p-4" role="status">
          <ProgressRing percent={onboardingPercent} label="Account setup progress" size={56} />
          <div className="text-sm">
            <p className="font-medium text-ink">Finish setting up PaySplit</p>
            <p className="text-muted">Your identity is verified. Add your income, wallets, beneficiaries and split rules to start splitting your salary.</p>
          </div>
        </div>
      )
    case 'pending_review':
      return (
        <Alert tone="warning" title="Your verification is being reviewed" action={<Link to="/onboarding" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>View status</Link>}>
          Salary splits and transfers unlock once you are approved. You can prepare wallets and draft rules meanwhile.
        </Alert>
      )
    case 'rejected':
      return (
        <Alert tone="error" title="Your verification was not approved" action={<Link to="/onboarding" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>See next steps</Link>}>
          {kyc.reason ?? 'Salary splits and transfers stay locked. See what you can do next.'}
        </Alert>
      )
    case 'action_required':
    case 'reverification_required':
      return (
        <Alert tone="error" title={kyc.overall === 'action_required' ? 'Action required on your verification' : 'Please verify your identity again'} action={continueLink('Continue verification')}>
          {kyc.reason ?? 'Salary splits and transfers are locked until this is done.'}
        </Alert>
      )
    default:
      return (
        <div className="flex flex-col gap-4 rounded-card border border-brand/40 bg-brand-soft p-4 sm:flex-row sm:items-center" role="status">
          {onboardingPercent !== null && <ProgressRing percent={onboardingPercent} label="Account setup progress" size={56} />}
          <div className="flex-1 text-sm">
            <p className="font-medium text-ink">Complete your onboarding</p>
            <p className="text-muted">Verify your identity to get your salary account and unlock salary splits.</p>
          </div>
          {continueLink(kyc.overall === 'not_started' ? 'Start verification' : 'Continue verification')}
        </div>
      )
  }
}
