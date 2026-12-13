import { ArrowLeft, Pause, Pencil, Play, Split, Trash2, Users } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ensureApiError } from '../../../api/errors'
import { StatusBadge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Card } from '../../../components/ui/Card'
import { Alert, EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { formatNaira } from '../../../utils/money'
import { formatDate } from '../../dashboard/dates'
import { humanise } from '../../dashboard/format'
import { ruleValue } from '../../wallets/ruleLabel'
import { categoriesApi } from '../../wallets/api'
import { beneficiariesApi } from '../api'
import { BeneficiaryAvatar } from '../components/BeneficiaryAvatar'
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
      {back}
      {notice && <Alert tone="success">{notice}</Alert>}
      {statusError && <Alert tone="error">{statusError}</Alert>}

      <Card className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-4">
            <BeneficiaryAvatar name={b.name} size="lg" />
            <div className="min-w-0">
              <h1 className="text-2xl font-medium tracking-tight break-words text-ink">{b.name}</h1>
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                {b.categoryName ?? 'No category'}
                {b.status && <StatusBadge status={b.status} />}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" leftIcon={<Pencil className="size-4" aria-hidden="true" />} onClick={() => setDialog('edit')}>
              Edit
            </Button>
            {canToggle && (
              <Button
                variant="secondary"
                size="sm"
                loading={togglingStatus}
                leftIcon={paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
                onClick={toggleStatus}
              >
                {paused ? 'Resume' : 'Pause'}
              </Button>
            )}
            <Button variant="secondary" size="sm" leftIcon={<Trash2 className="size-4" aria-hidden="true" />} onClick={() => setDialog('delete')}>
              Delete
            </Button>
          </div>
        </div>

        {paused && (
          <Alert tone="warning" title="This beneficiary is paused">
            Your salary splits skip paused beneficiaries. Resume it to start sending money again.
          </Alert>
        )}

        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Detail label="Account name" value={b.name} />
          <Detail label="Bank" value={b.bankName} />
          <Detail label="Account number" value={maskedAccount(b)} hint="Only the last four digits are shown." />
          <Detail label="Narration" value={b.narration} empty="No narration" />
          <Detail label="Total allocated" value={b.totalAllocated !== null ? formatNaira(b.totalAllocated) : null} />
          <Detail label="Added" value={b.createdAt ? formatDate(b.createdAt) : null} />
          <div className="rounded-control border border-border p-3 sm:col-span-2 lg:col-span-3">
            <dt className="flex items-center gap-1.5 text-muted">
              <Split className="size-4" aria-hidden="true" /> Split rule
            </dt>
            <dd className="mt-1">
              {b.rule ? (
                <span className="flex flex-wrap items-center gap-2 text-ink">
                  <span className="font-medium">{b.rule.name ?? 'Linked rule'}</span>
                  {b.rule.status && <StatusBadge status={b.rule.status} />}
                  {b.rule.method && <span className="text-muted">{humanise(b.rule.method)}</span>}
                  {ruleValue(b.rule) && <span className="text-muted">· {ruleValue(b.rule)}</span>}
                </span>
              ) : (
                <span className="text-muted">
                  No rule sends money to this beneficiary yet.{' '}
                  <Link to="/split-rules" className="text-primary hover:underline">
                    Go to split rules
                  </Link>
                </span>
              )}
            </dd>
          </div>
        </dl>
      </Card>

      <BeneficiaryTransactions beneficiaryId={b.id} />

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
      <dd className="mt-0.5 font-medium text-ink tabular-nums">{value ?? <span className="font-normal text-subtle-ink">{empty}</span>}</dd>
      {hint && value && <dd className="text-xs text-subtle-ink">{hint}</dd>}
    </div>
  )
}
