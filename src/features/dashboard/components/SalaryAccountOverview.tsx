import { Check, Copy, Eye, EyeOff, Landmark } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { StatusBadge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Section } from '../../../components/ui/Card'
import { ErrorState, Skeleton } from '../../../components/ui/States'
import type { ApiError } from '../../../types/api'
import type { SalaryAccount } from '../../onboarding/types'
import { maskAccountNumber, naira } from '../format'

interface Props {
  account: SalaryAccount | undefined
  loading: boolean
  error: ApiError | null
  onRetry: () => void
  /** True when KYC is approved; decides the next action for a missing account. */
  kycApproved: boolean
}

const notActive: Record<Exclude<SalaryAccount['status'], 'active'>, string> = {
  not_issued: 'Your salary account is issued after your identity is verified.',
  pending: 'Our banking partner is creating your salary account. Your account number will appear here once it is active.',
  failed: 'We could not create your salary account. Please contact PaySplit support.',
  closed: 'This salary account is closed and cannot receive salary payments. Contact PaySplit support if this is unexpected.',
  unknown: 'We could not read your salary account status. Please refresh.',
}

/**
 * Salary account details (GET /salary-account). The account number is
 * masked by default and shown only for an active account.
 */
export function SalaryAccountOverview({ account, loading, error, onRetry, kycApproved }: Props) {
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)

  return (
    <Section
      id="salary-account"
      title="Salary account"
      description="Give these details to your employer"
      actions={account && <StatusBadge status={account.status === 'unknown' ? (account.rawStatus ?? 'unknown') : account.status} />}
    >
      {loading && !account ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Loading salary account">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-12" />
        </div>
      ) : error && !account ? (
        <ErrorState className="py-4" title="Salary account unavailable" description="We could not load it right now." onRetry={onRetry} />
      ) : account ? (
        account.status === 'active' && account.accounts[0] ? (
          <div className="flex flex-col gap-4">
            {account.accounts.map((item) => (
              <dl key={item.accountNumber} className="grid gap-3 text-sm">
                <div>
                  <dt className="text-muted">Account number</dt>
                  <dd className="mt-0.5 flex flex-wrap items-center gap-1 text-lg font-semibold tracking-wider text-ink tabular-nums">
                    <span>{revealed ? item.accountNumber : maskAccountNumber(item.accountNumber)}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-pressed={revealed}
                      aria-label={revealed ? 'Hide account number' : 'Show account number'}
                      onClick={() => setRevealed((v) => !v)}
                      leftIcon={revealed ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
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
                      leftIcon={copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                    />
                  </dd>
                </div>
                {item.bankName && (
                  <div>
                    <dt className="text-muted">Bank</dt>
                    <dd className="mt-0.5 font-medium text-ink">{item.bankName}</dd>
                  </div>
                )}
                {item.accountName && (
                  <div>
                    <dt className="text-muted">Account name</dt>
                    <dd className="mt-0.5 font-medium text-ink">{item.accountName}</dd>
                  </div>
                )}
              </dl>
            ))}
            {account.balance !== null && (
              <p className="border-t border-border pt-3 text-sm text-muted">
                Available balance <span className="block text-base font-semibold text-ink tabular-nums">{naira(account.balance)}</span>
              </p>
            )}
            <p className="sr-only" role="status">
              {copied ? 'Account number copied to clipboard' : ''}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-primary" aria-hidden="true">
                <Landmark className="size-5" />
              </span>
              <p className="text-sm text-muted">
                {account.status === 'active'
                  ? 'Your account is active, but its details did not load. Please refresh.'
                  : account.needsIdentity
                    ? 'Add your BVN or NIN so our banking partner can issue your salary account.'
                    : notActive[account.status]}
              </p>
            </div>
            {(account.status === 'not_issued' && !kycApproved) || account.needsIdentity ? (
              <Link to="/onboarding" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
                {account.needsIdentity ? 'Add BVN or NIN' : 'Complete verification'}
              </Link>
            ) : null}
          </div>
        )
      ) : null}
    </Section>
  )
}
