import { CircleCheck, Star } from 'lucide-react'
import { Link } from 'react-router'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useAuth } from '../authContext'

const steps = [
  { step: 'Step 1', title: 'Profile & Identity Verification', detail: 'Biometric liveness' },
  { step: 'Step 2', title: 'Setup Checklist', detail: 'Income, wallets & rules' },
]

/** Shown once after a new account's password is created. */
export function WelcomePage() {
  useDocumentTitle('Welcome')
  const { user } = useAuth()
  const firstName = typeof user?.firstName === 'string' ? user.firstName : undefined

  return (
    <div className="text-center">
      <span className="mx-auto mb-5 grid size-16 place-items-center rounded-full bg-success-soft text-success" aria-hidden="true">
        <CircleCheck className="size-8" />
      </span>
      <h1 className="text-2xl font-medium text-ink">Welcome to PaySplit{firstName ? `, ${firstName}` : ''}</h1>
      <p className="mt-2 text-sm text-muted">
        Your account and security credentials are confirmed. Let&apos;s personalise your profile and set up your salary
        partitions.
      </p>
      <ol className="mt-6 grid gap-3 text-left sm:grid-cols-2">
        {steps.map((item) => (
          <li key={item.step} className="rounded-card border border-border p-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-2.5 py-1 text-xs text-muted">
              <Star className="size-3.5" aria-hidden="true" />
              {item.step}
            </span>
            <p className="mt-3 font-medium text-ink">{item.title}</p>
            <p className="text-sm text-muted">{item.detail}</p>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row">
        <Link to="/" className={buttonClasses({ variant: 'secondary', size: 'lg', fullWidth: true })}>
          Go to dashboard
        </Link>
        <Link to="/onboarding" className={buttonClasses({ size: 'lg', fullWidth: true })}>
          Continue to KYC
        </Link>
      </div>
    </div>
  )
}
