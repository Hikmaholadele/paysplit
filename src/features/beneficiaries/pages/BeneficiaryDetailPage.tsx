import { ArrowLeft, Pause, Pencil, Play, RotateCcw, Split, Trash2, Users } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ensureApiError } from '../../../api/errors'
import { StatusBadge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Card } from '../../../components/ui/Card'
import { PageHeader } from '../../../components/PageHeader'
import { StatCard } from '../../dashboard/components/StatCard'
import { Alert, EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { formatNaira } from '../../../utils/money'
import { formatDate } from '../../dashboard/dates'
import { humanise } from '../../dashboard/format'
import { ruleValue } from '../../wallets/ruleLabel'
import { categoriesApi } from '../../wallets/api'
import { beneficiariesApi } from '../api'
import { BeneficiaryTransactions } from '../components/BeneficiaryTransactions'
import { DeleteBeneficiaryModal } from '../components/DeleteBeneficiaryModal'
import { EditBeneficiaryModal } from '../components/EditBeneficiaryModal'
import { isActive, isPaused, maskedAccount } from '../format'
import { beneficiaryFormError } from '../messages'

const loadCategories = () => categoriesApi.list()
const BACK_TO = '/destinations?tab=beneficiaries'

/** Beneficiary detail (GET /beneficiaries/{id}) with edit, pause/resume, delete and transfer history. */
export function BeneficiaryDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const load = useCallback(() => beneficiariesApi.get(id), [id])
  const beneficiary = useResource(load)
  const categories = useResource(loadCategories)
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const [notice, setNotice] = useState<string>()
  const [statusError, setStatusError] = useState<string>()
  const [togglingStatus, setTogglingStatus] = useState(false)
  const b = beneficiary.data
  useDocumentTitle(b ? b.name : 'Beneficiary')

  const back = (
    <Link to={BACK_TO} className={buttonClasses({ variant: 'link', size: 'sm', className: 'self-start' })}>
      <ArrowLeft className="size-4" aria-hidden="true" /> Back to beneficiaries
    </Link>
  )

  if (beneficiary.loading && !b) {
    return (
      <div className="flex flex-col gap-6" role="status" aria-label="Loading beneficiary">
        {back}
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-48 rounded-card" />
      </div>
    )
  }
  if (!b) {
    const notFound = beneficiary.error?.status === 404
    return (
      <div className="flex flex-col gap-6">
        {back}
        <Card>
          {notFound ? (
            <EmptyState
              icon={<Users className="size-6" />}
              title="Beneficiary not found"
              description="It may have been deleted."
              action={
                <Link to={BACK_TO} className={buttonClasses({ size: 'sm' })}>
                  See your beneficiaries
                </Link>
              }
            />
          ) : (
            <ErrorState title="We could not load this beneficiary" description="Please try again." onRetry={beneficiary.reload} />
          )}
        </Card>
      </div>
    )
  }

  const paused = isPaused(b)
  const canToggle = paused || isActive(b)

  /** PATCH { status } to pause or resume; success only after the backend confirms. */
  async function toggleStatus() {
    if (!b) return
    setTogglingStatus(true)
    setStatusError(undefined)
    setNotice(undefined)
    try {
      await beneficiariesApi.update(b.id, { status: paused ? 'active' : 'paused' })
      setNotice(paused ? `${b.name} is active again and will receive money from your splits.` : `${b.name} is paused. Your splits will skip this beneficiary.`)
      beneficiary.reload()
    } catch (error) {
      setStatusError(beneficiaryFormError(ensureApiError(error)).message)
    } finally {
      setTogglingStatus(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Destinations" titleAs="p" trail={[{ label: 'Destinations', to: BACK_TO }]} current={b.name} />
      {notice && <Alert tone="success">{notice}</Alert>}
      {statusError && <Alert tone="error">{statusError}</Alert>}

      <div className="flex flex-col gap-5 rounded-[2rem] border border-border bg-surface p-3 sm:p-4">
        <div className="flex flex-col gap-3 px-1 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Link to={BACK_TO} className="grid size-9 shrink-0 place-items-center rounded-full text-ink hover:bg-subtle">
              <ArrowLeft className="size-5" aria-hidden="true" />
              <span className="sr-only">Back to beneficiaries</span>
            </Link>
            <h1 className="min-w-0 text-xl break-words text-ink sm:text-2xl">{b.name}</h1>
            {b.status && <StatusBadge status={b.status} />}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" leftIcon={<Pencil className="size-4" aria-hidden="true" />} onClick={() => setDialog('edit')}>
              Edit
            </Button>
            {canToggle && (
              <Button
                variant="ghost"
                size="sm"
                loading={togglingStatus}
                leftIcon={paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
                onClick={toggleStatus}
              >
                {paused ? 'Resume' : 'Pause'}
              </Button>
            )}
            <Button variant="ghost" size="sm" leftIcon={<Trash2 className="size-4" aria-hidden="true" />} onClick={() => setDialog('delete')}>
              Delete
            </Button>
          </div>
        </div>

        {paused && (
          <Alert tone="warning" title="This beneficiary is paused">
            Your salary splits skip paused beneficiaries. Resume it to start sending money again.
          </Alert>
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            <StatCard label="Total Allocated" value={b.totalAllocated !== null ? formatNaira(b.totalAllocated, { decimals: false }) : null} footer="Cumulative salary split" />

            <section aria-labelledby="ben-rule-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-subtle p-3">
              <h2 id="ben-rule-heading" className="px-1 text-base text-ink">
                Linked Rule
              </h2>
              <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3">
                {b.rule ? (
                  <>
                    <div>
                      <p className="text-sm text-muted">Allocation Method &amp; Value</p>
                      <p className="mt-1 text-xl font-semibold text-ink">{ruleValue(b.rule) ?? (b.rule.method ? humanise(b.rule.method) : 'Not available')}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                        {b.rule.name ?? 'Linked rule'}
                        {b.rule.status && <StatusBadge status={b.rule.status} />}
                      </p>
                    </div>
                    {b.rule.id && (
                      <Link to={`/split-rules/${encodeURIComponent(b.rule.id)}`} className={buttonClasses({ variant: 'outline', size: 'sm', fullWidth: true })}>
                        <RotateCcw className="size-4" aria-hidden="true" /> Reconfigure Rule
                      </Link>
                    )}
                    {b.updatedAt && <p className="text-xs text-muted">Last Modified: {formatDate(b.updatedAt)}</p>}
                  </>
                ) : (
                  <>
                    <p className="text-sm text-muted">No rule sends money to this beneficiary yet.</p>
                    <Link to="/split-rules" className={buttonClasses({ variant: 'outline', size: 'sm', fullWidth: true })}>
                      <Split className="size-4" aria-hidden="true" /> Go to split rules
                    </Link>
                  </>
                )}
              </div>
            </section>

            <section aria-labelledby="ben-account-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
              <h2 id="ben-account-heading" className="sr-only">
                Account details
              </h2>
              <dl className="flex flex-col gap-3 text-sm">
                <div>
                  <dt className="text-muted">Account Number</dt>
                  <dd className="text-2xl font-medium tracking-tight text-ink tabular-nums">{maskedAccount(b) ?? 'Not available'}</dd>
                  {maskedAccount(b) && <dd className="text-xs text-subtle-ink">Only the last four digits are shown.</dd>}
                </div>
                <Detail label="Account Name" value={b.name} />
                <Detail label="Bank Name" value={b.bankName} />
                <Detail label="Category" value={b.categoryName} empty="No category" />
                <Detail label="Narration" value={b.narration} empty="No narration" />
                <Detail label="Added" value={b.createdAt ? formatDate(b.createdAt) : null} />
              </dl>
            </section>
          </div>

          <BeneficiaryTransactions beneficiaryId={b.id} category={b.categoryName} />
        </div>
      </div>

      <EditBeneficiaryModal
        open={dialog === 'edit'}
        onClose={() => setDialog(null)}
        beneficiary={b}
        categories={categories.data}
        categoriesError={!!categories.error}
        onRetryCategories={categories.reload}
        onSaved={() => {
          setDialog(null)
          setStatusError(undefined)
          setNotice('Beneficiary updated.')
          beneficiary.reload()
        }}
      />
      <DeleteBeneficiaryModal
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        beneficiary={b}
        onPauseInstead={() => {
          setDialog(null)
          void toggleStatus()
        }}
        onDeleted={() => navigate(BACK_TO, { state: { notice: `${b.name} was deleted.` } })}
      />
    </div>
  )
}

function Detail({ label, value, hint, empty = 'Not available' }: { label: string; value: string | null; hint?: string; empty?: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium break-words text-ink">{value ?? <span className="font-normal text-subtle-ink">{empty}</span>}</dd>
      {hint && value && <dd className="text-xs text-subtle-ink">{hint}</dd>}
    </div>
  )
}
