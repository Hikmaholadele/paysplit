import { Check, Copy, LogOut } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Modal } from '../../../components/ui/Modal'
import { Skeleton } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import type { SalaryAccount } from '../../onboarding/types'
import { cn } from '../../../utils/cn'
import { humanise } from '../../dashboard/format'
import { salaryAccountApi } from '../../onboarding/api'
import { profileApi } from '../../settings/api'
import { ProfileAvatar } from '../../settings/components/ProfileAvatar'
import { safeImageUrl } from '../../settings/normalise'
import { useShellAvatar } from '../../settings/avatarStore'
import { useAuth } from '../authContext'

/** Header button (photo and first name, as in the designs) that opens the account panel. */
export function AccountMenu() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const firstName = typeof user?.firstName === 'string' ? user.firstName : ''
  const name = [user?.firstName, user?.lastName].filter((v) => typeof v === 'string' && v).join(' ')
  const avatar = useAccountAvatar()

  return (
    <>
      <button
        type="button"
        aria-label="Account"
        onClick={() => setOpen(true)}
        className="flex h-10 items-center gap-2 rounded-control border border-border bg-surface pr-1 pl-1 text-sm text-ink hover:bg-subtle sm:pr-3"
      >
        <ProfileAvatar src={avatar} name={name} className="size-7 text-xs" />
        {firstName && <span className="hidden max-w-24 truncate sm:inline">{firstName}</span>}
      </button>
      <AccountPanel open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function useAccountAvatar(): string | null {
  const { user } = useAuth()
  // The settings page publishes the confirmed photo; otherwise use /auth/me's field, if any.
  const shellAvatar = useShellAvatar()
  const userImage = typeof user?.profileImageUrl === 'string' ? safeImageUrl(user.profileImageUrl) : null
  return shellAvatar === undefined ? userImage : shellAvatar
}

/**
 * Account panel from the Figma dashboard: name and tier (GET /users/me/profile),
 * salary account number, name and bank (GET /salary-account), Log Out with
 * confirmation, and View Profile. Also opened by "View Account Details".
 */
export function AccountPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, logout } = useAuth()
  const [confirming, setConfirming] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const name = [user?.firstName, user?.lastName].filter((v) => typeof v === 'string' && v).join(' ')
  const avatar = useAccountAvatar()

  async function handleSignOut() {
    setSigningOut(true)
    // Clearing the session unmounts this panel; the route guard then shows sign in.
    await logout()
  }

  return (
    <>
      <Modal
        open={open && !confirming}
        onClose={onClose}
        title={name || 'Your account'}
        description={open ? <TierLine /> : undefined}
        leading={<ProfileAvatar src={avatar} name={name} className="size-12" />}
        size="sm"
        footer={
          <div className="grid w-full grid-cols-2 gap-3">
            <Button variant="secondary" leftIcon={<LogOut className="size-4" aria-hidden="true" />} onClick={() => setConfirming(true)}>
              Log Out
            </Button>
            <Link to="/settings/profile" className={buttonClasses()} onClick={onClose}>
              View Profile
            </Link>
          </div>
        }
      >
        {open && <AccountDetails />}
      </Modal>

      <Modal
        open={open && confirming}
        onClose={() => {
          setConfirming(false)
          onClose()
        }}
        title="Sign out of PaySplit?"
        description="You will be signed out on all your devices and will need to sign in again."
        size="sm"
        footer={
          <div className="grid w-full grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={signingOut}>
              Cancel
            </Button>
            <Button onClick={handleSignOut} loading={signingOut}>
              Sign out
            </Button>
          </div>
        }
      />
    </>
  )
}

const loadProfile = () => profileApi.get()
const loadAccount = () => salaryAccountApi.get()

function TierLine() {
  const profile = useResource(loadProfile)
  const tier = profile.data?.tier
  return tier ? <>{/^\d+$/.test(tier) ? `Tier ${tier}` : humanise(tier)}</> : null
}

export function AccountDetails() {
  const account = useResource(loadAccount)
  const [copied, setCopied] = useState(false)
  const item = account.data?.status === 'active' ? account.data.accounts[0] : undefined

  if (account.loading && !account.data) {
    return (
      <div role="status" aria-label="Loading account details" className="flex flex-col gap-3">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-10 w-1/2" />
      </div>
    )
  }
  if (!item) {
    const data = account.data
    const message = account.error && !data ? 'Your account details could not be loaded right now.' : data ? salaryAccountMessage(data) : SALARY_STATUS_TEXT.not_issued
    return (
      <p className="text-sm text-muted">
        {message}{' '}
        {!account.error && (data?.needsIdentity || data?.status === 'not_issued' || !data) && (
          <Link to="/onboarding" className="font-medium text-primary hover:underline">
            {data?.needsIdentity ? 'Add BVN or NIN' : 'View verification'}
          </Link>
        )}
      </p>
    )
  }

  return (
    <>
    <dl className="flex flex-col gap-4">
      <div>
        <dt className="text-sm text-muted">Account Number:</dt>
        <dd className="mt-1 flex items-center justify-between gap-2">
          <span className="text-3xl tracking-wide text-ink tabular-nums">{item.accountNumber}</span>
          <button
            type="button"
            aria-label={copied ? 'Account number copied' : 'Copy account number'}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(item.accountNumber)
                setCopied(true)
                window.setTimeout(() => setCopied(false), 2000)
              } catch {
                setCopied(false)
              }
            }}
            className={cn('grid size-9 place-items-center rounded-control hover:bg-success-soft', 'text-success')}
          >
            {copied ? <Check className="size-5" aria-hidden="true" /> : <Copy className="size-5" aria-hidden="true" />}
          </button>
        </dd>
      </div>
      {item.accountName && (
        <div>
          <dt className="text-sm text-muted">Account Name:</dt>
          <dd className="mt-0.5 text-ink">{item.accountName}</dd>
        </div>
      )}
      {item.bankName && (
        <div>
          <dt className="text-sm text-muted">Bank Name:</dt>
          <dd className="mt-0.5 text-ink">{item.bankName}</dd>
        </div>
      )}
    </dl>
    <p className="sr-only" role="status">
      {copied ? 'Account number copied to clipboard' : ''}
    </p>
    </>
  )
}

/** What each GET /salary-account status means for the user. */
const SALARY_STATUS_TEXT: Record<SalaryAccount['status'], string> = {
  not_issued: 'Your dedicated salary account number appears here once your identity is verified and the account is active.',
  pending: 'Our banking partner is creating your salary account. Your account number will appear here once it is ready.',
  active: '',
  failed: 'We could not create your salary account. Please check back later or contact PaySplit support.',
  closed: 'This salary account is closed and cannot receive payments.',
  unknown: 'We could not read the status of your salary account.',
}

function salaryAccountMessage(account: SalaryAccount): string {
  if (account.needsIdentity) return 'Add your BVN or NIN so we can issue your salary account.'
  return SALARY_STATUS_TEXT[account.status]
}
