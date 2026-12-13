import { ArrowLeft, Pause, Pencil, Play, Split, Trash2, UserRound, WalletCards } from 'lucide-react'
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
import { formatDate, formatDateTime } from '../../dashboard/dates'
import { splitRulesApi } from '../api'
import { AllocationExplainer } from '../components/AllocationExplainer'
import { DeleteRuleModal } from '../components/DeleteRuleModal'
import { EditRuleModal } from '../components/EditRuleModal'
import { allocationLabel, destinationPath, destinationTypeLabel, isRuleActive, isRulePaused, methodLabel } from '../format'
import { ruleFormError } from '../messages'

const BACK_TO = '/split-rules'

/** One rule (GET /split-rules/{id}) with edit, pause/resume and delete. */
export function RuleDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const load = useCallback(() => splitRulesApi.get(id), [id])
  const resource = useResource(load)
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const [notice, setNotice] = useState<string>()
  const [statusError, setStatusError] = useState<string>()
  const [toggling, setToggling] = useState(false)
  const rule = resource.data
  useDocumentTitle(rule ? rule.name : 'Split rule')

  const back = (
    <Link to={BACK_TO} className={buttonClasses({ variant: 'link', size: 'sm', className: 'self-start' })}>
      <ArrowLeft className="size-4" aria-hidden="true" /> Back to split rules
    </Link>
  )

  if (resource.loading && !rule) {
    return (
      <div className="flex flex-col gap-6" role="status" aria-label="Loading rule">
        {back}
        <Skeleton className="h-64 rounded-card" />
      </div>
    )
  }
  if (!rule) {
    return (
      <div className="flex flex-col gap-6">
        {back}
        <Card>
          {resource.error?.status === 404 ? (
            <EmptyState
              icon={<Split className="size-6" />}
              title="Rule not found"
              description="It may have been deleted."
              action={
                <Link to={BACK_TO} className={buttonClasses({ size: 'sm' })}>
                  See your rules
                </Link>
              }
            />
          ) : (
            <ErrorState title="We could not load this rule" description="Please try again." onRetry={resource.reload} />
          )}
        </Card>
      </div>
    )
  }

  const paused = isRulePaused(rule)
  const destinationLink = destinationPath(rule)
  const DestinationIcon = rule.destinationType === 'beneficiary' ? UserRound : WalletCards

  async function toggleStatus() {
    if (!rule) return
    setToggling(true)
    setStatusError(undefined)
    setNotice(undefined)
    try {
      await splitRulesApi.update(rule.id, { status: paused ? 'active' : 'paused' })
      setNotice(paused ? 'This rule is active again.' : 'This rule is paused. Splits will skip it until you resume it.')
      resource.reload()
    } catch (error) {
      setStatusError(ruleFormError(ensureApiError(error)).message)
    } finally {
      setToggling(false)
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
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-soft text-primary" aria-hidden="true">
              <Split className="size-6" />
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-medium tracking-tight break-words text-ink">{rule.name}</h1>
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                Priority {rule.priority ?? 'not set'}
                {rule.status && <StatusBadge status={rule.status} />}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" leftIcon={<Pencil className="size-4" aria-hidden="true" />} onClick={() => setDialog('edit')}>
              Edit
            </Button>
            {(paused || isRuleActive(rule)) && (
              <Button
                variant="secondary"
                size="sm"
                loading={toggling}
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
          <Alert tone="warning" title="This rule is paused">
            Salary splits skip paused rules. Resume it to start allocating again.
          </Alert>
        )}

        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-muted">{destinationTypeLabel(rule.destinationType)}</dt>
            <dd className="mt-0.5 flex items-center gap-1.5 font-medium text-ink">
              <DestinationIcon className="size-4 text-muted" aria-hidden="true" />
              {destinationLink && rule.destinationName ? (
                <Link to={destinationLink} className="text-primary hover:underline">
                  {rule.destinationName}
                </Link>
              ) : (
                (rule.destinationName ?? <span className="font-normal text-subtle-ink">Not available</span>)
              )}
            </dd>
          </div>
          <Detail label="Destination type" value={rule.destinationType ? destinationTypeLabel(rule.destinationType) : null} />
          <Detail label="Priority" value={rule.priority !== null ? `${rule.priority} (1 runs first)` : null} />
          <Detail label="Allocation method" value={rule.method ? methodLabel(rule.method) : null} />
          <Detail label="Allocation value" value={allocationLabel(rule)} />
          <Detail label="Allocated this month" value={rule.allocatedThisMonth !== null ? formatNaira(rule.allocatedThisMonth) : null} />
          {rule.totalAllocated !== null && <Detail label="Total allocated" value={formatNaira(rule.totalAllocated)} />}
          {rule.lastRunAt && <Detail label="Last run" value={formatDateTime(rule.lastRunAt)} />}
          <Detail label="Created" value={rule.createdAt ? formatDate(rule.createdAt) : null} />
          <Detail label="Last modified" value={rule.updatedAt ? formatDate(rule.updatedAt) : null} />
        </dl>

        {rule.method && rule.value !== null && <AllocationExplainer method={rule.method} value={rule.value} destinationName={rule.destinationName ?? 'this destination'} />}
      </Card>

      <EditRuleModal
        open={dialog === 'edit'}
        onClose={() => setDialog(null)}
        rule={rule}
        onSaved={() => {
          setDialog(null)
          setStatusError(undefined)
          setNotice('Rule updated.')
          resource.reload()
        }}
      />
      <DeleteRuleModal
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        rule={rule}
        onPauseInstead={() => {
          setDialog(null)
          void toggleStatus()
        }}
        onDeleted={() => navigate(BACK_TO, { state: { notice: `"${rule.name}" was deleted.` } })}
      />
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium text-ink tabular-nums">{value ?? <span className="font-normal text-subtle-ink">Not available</span>}</dd>
    </div>
  )
}
