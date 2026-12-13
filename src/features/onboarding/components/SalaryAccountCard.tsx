import { Check, Copy, Landmark } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { StatusBadge } from '../../../components/ui/Badge'
import { Section } from '../../../components/ui/Card'
import { Alert, ErrorState, Skeleton } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { salaryAccountApi } from '../api'
import type { FundingAccount, SalaryAccount } from '../types'
import { NigeriaIdForm } from './NigeriaIdForm'

const loadSalaryAccount = () => salaryAccountApi.get()

const copy: Record<SalaryAccount['status'], { title: string; body: string }> = {
  not_issued: {
    title: 'Not issued yet',
    body: 'Your salary account has not been issued yet. It is created once your identity is approved and our banking partner confirms it.',
  },
  pending: {
    title: 'Being set up',
    body: 'Our banking partner is creating your salary account. This can take a few minutes. Your account number will appear here once it is ready.',
  },
  active: { title: 'Active', body: 'Share these details with your employer so your salary is paid into PaySplit.' },
  failed: {
    title: 'Setup failed',
    body: 'We could not create your salary account. Please check back later or contact PaySplit support.',
  },
  closed: {
    title: 'Closed',
    body: 'This salary account is closed and cannot receive payments. Contact PaySplit support if you think this is a mistake.',
  },
  unknown: {
    title: 'Status unavailable',
    body: 'We could not read the status of your salary account. Please refresh to try again.',
  },
}

/**
 * Salary account status from GET /salary-account. Account details are
 * shown only when the backend reports the account as active; when it asks
 * for a BVN or NIN (`add_bvn_or_nin`), the ID form is shown.
 */
export function SalaryAccountCard() {
  const { data, error, loading, reload } = useResource(loadSalaryAccount)

  return (
    <Section
      title="Salary account"
      description="Where your employer pays your salary"
      actions={data && <StatusBadge status={data.status === 'unknown' ? (data.rawStatus ?? 'unknown') : data.status} />}
    >
      {loading && !data ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Loading salary account">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-16" />
        </div>
      ) : error && !data ? (
        <ErrorState
          className="py-6"
          title="We could not load your salary account"
          description={error.status === 0 ? error.message : 'Please try again.'}
          onRetry={reload}
        />
      ) : data ? (
        <SalaryAccountBody account={data} onChanged={reload} refreshing={loading} />
      ) : null}
    </Section>
  )
}

function SalaryAccountBody({ account, onChanged, refreshing }: { account: SalaryAccount; onChanged: () => void; refreshing: boolean }) {
  const [submitted, setSubmitted] = useState(false)
  const text = copy[account.status]

  if (account.status === 'active' && account.accounts.length > 0) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">{text.body}</p>
        {account.accounts.map((item) => (
          <AccountDetails key={item.accountNumber} account={item} />
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-primary" aria-hidden="true">
          <Landmark className="size-5" />
        </span>
        <div>
          <p className="font-medium text-ink">{account.status === 'active' ? 'Account details not available yet' : text.title}</p>
          <p className="text-sm text-muted">
            {account.status === 'active'
              ? 'Your account is active, but its details did not load. Refresh to try again.'
              : account.needsIdentity && !submitted
                ? 'One more detail is needed before we can issue your salary account.'
                : text.body}
          </p>
          {account.reason && account.status !== 'active' && <p className="mt-1 text-sm text-muted">{account.reason}</p>}
        </div>
      </div>

      {account.needsIdentity && !submitted && (
        <div className="flex flex-col gap-4 rounded-card border border-border p-4">
          <div>
            <h3 className="font-medium text-ink">Add your BVN or NIN</h3>
            <p className="text-sm text-muted">
              Our banking partner needs a Nigerian BVN or NIN to issue your salary account. We check it against your verified
              name{' '}and date of birth.
            </p>
          </div>
          <NigeriaIdForm
            submitLabel="Submit"
            onSubmit={async (body) => {
              await salaryAccountApi.addIdentity(body)
              setSubmitted(true)
              onChanged()
            }}
          />
        </div>
      )}
      {submitted && (
        <Alert tone="success" title="Details submitted">
          Thanks. We will update your salary account status here.
        </Alert>
      )}

      {account.status !== 'active' && account.status !== 'closed' && (
        <div>
          <Button variant="secondary" size="sm" loading={refreshing} onClick={onChanged}>
            Refresh status
          </Button>
        </div>
      )}
    </div>
  )
}

function AccountDetails({ account }: { account: FundingAccount }) {
  const [copied, setCopied] = useState(false)
  const copyNumber = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(account.accountNumber)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }, [account.accountNumber])

  return (
    <>
    <dl className="grid gap-4 rounded-card border border-border bg-subtle p-4 sm:grid-cols-3">
      <div>
        <dt className="text-xs text-muted">Account number</dt>
        <dd className="mt-1 flex items-center gap-2 text-lg font-semibold tracking-wider text-ink tabular-nums">
          {account.accountNumber}
          <Button
            variant="ghost"
            size="sm"
            onClick={copyNumber}
            aria-label={copied ? 'Account number copied' : 'Copy account number'}
            leftIcon={copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          >
            <span className="sr-only sm:not-sr-only">{copied ? 'Copied' : 'Copy'}</span>
          </Button>
        </dd>
      </div>
      {account.bankName && (
        <div>
          <dt className="text-xs text-muted">Bank</dt>
          <dd className="mt-1 font-medium text-ink">{account.bankName}</dd>
        </div>
      )}
      {account.accountName && (
        <div>
          <dt className="text-xs text-muted">Account name</dt>
          <dd className="mt-1 font-medium text-ink">{account.accountName}</dd>
        </div>
      )}
    </dl>
    <p className="sr-only" role="status">
      {copied ? 'Account number copied to clipboard' : ''}
    </p>
    </>
  )
}
