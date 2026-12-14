import { Lock, Pause, Pencil, Play, Plus, Search, Split, Trash2, UserRound, WalletCards } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ensureApiError } from '../../../api/errors'
import { PageHeader } from '../../../components/PageHeader'
import { StatusBadge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { DataTable, type Column } from '../../../components/ui/DataTable'
import { IconButton } from '../../../components/ui/IconButton'
import { Pagination } from '../../../components/ui/Pagination'
import { Alert, EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { Tabs } from '../../../components/ui/Tabs'
import { TextInput } from '../../../components/ui/TextInput'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { cn } from '../../../utils/cn'
import { formatNaira } from '../../../utils/money'
import { formatDateTime } from '../../dashboard/dates'
import { kycApi } from '../../onboarding/api'
import { RULES_PAGE_SIZE, splitRulesApi } from '../api'
import { CreateRuleModal } from '../components/CreateRuleModal'
import { SuccessModal } from '../../../components/ui/SuccessModal'
import { DeleteRuleModal } from '../components/DeleteRuleModal'
import { EditRuleModal } from '../components/EditRuleModal'
import { RulesSummary } from '../components/RulesSummary'
import { allocationLabel, destinationTypeLabel, isRuleActive, isRulePaused, methodLabel } from '../format'
import { ruleFormError } from '../messages'
import type { RuleStatusFilter, SplitRule } from '../types'

const loadSummary = () => splitRulesApi.summary()
const loadKyc = () => kycApi.status()
const rulePath = (rule: SplitRule) => `/split-rules/${encodeURIComponent(rule.id)}`

function DestinationCell({ rule }: { rule: SplitRule }) {
  const Icon = rule.destinationType === 'beneficiary' ? UserRound : WalletCards
  return (
    <span className="flex items-center gap-2">
      <Icon className="size-4 shrink-0 text-muted" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block truncate">{rule.destinationName ?? <span className="text-subtle-ink">Not available</span>}</span>
        <span className="block text-xs text-muted">{destinationTypeLabel(rule.destinationType)}</span>
      </span>
    </span>
  )
}

/** Split Rules: summary, rules in priority order, and create / edit / pause / delete. */
export function SplitRulesPage() {
  useDocumentTitle('Split rules')
  const location = useLocation()
  const navigate = useNavigate()
  const summary = useResource(loadSummary)
  const kyc = useResource(loadKyc)
  const [query, setQuery] = useState('')
  const search = useDebouncedValue(query.trim(), 350)
  const [status, setStatus] = useState<RuleStatusFilter>('all')
  const [page, setPage] = useState(1)
  const [lastSearch, setLastSearch] = useState(search)
  if (lastSearch !== search) {
    setLastSearch(search)
    setPage(1)
  }
  const loader = useCallback(() => splitRulesApi.list({ page, status, search }), [page, status, search])
  const rules = useResource(loader)
  const [creating, setCreating] = useState(false)
  // The target stays set after a dialog closes so the dialog can return focus cleanly.
  const [target, setTarget] = useState<SplitRule | null>(null)
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const openDialog = (kind: 'edit' | 'delete', rule: SplitRule) => {
    setTarget(rule)
    setDialog(kind)
  }
  const [busyId, setBusyId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | undefined>(() => (location.state as { notice?: string } | null)?.notice)
  const [actionError, setActionError] = useState<string>()
  const [createdName, setCreatedName] = useState<string | null>(null)
  const kycApproved = kyc.data ? kyc.data.overall === 'approved' : null
  const filtered = search !== '' || status !== 'all'

  function refresh(message?: string) {
    setActionError(undefined)
    if (message) setNotice(message)
    rules.reload()
    summary.reload()
  }

  /** PATCH { status }; the list changes only after the backend confirms. */
  async function toggle(rule: SplitRule) {
    const next = isRulePaused(rule) ? 'active' : 'paused'
    setBusyId(rule.id)
    setActionError(undefined)
    setNotice(undefined)
    try {
      await splitRulesApi.update(rule.id, { status: next })
      refresh(next === 'paused' ? `"${rule.name}" is paused. Splits will skip it.` : `"${rule.name}" is active again.`)
    } catch (error) {
      setActionError(ruleFormError(ensureApiError(error)).message)
    } finally {
      setBusyId(null)
    }
  }

  const actions = (rule: SplitRule) => (
    <span className="flex items-center justify-end gap-1">
      {(isRuleActive(rule) || isRulePaused(rule)) && (
        <IconButton
          label={`${isRulePaused(rule) ? 'Resume' : 'Pause'} ${rule.name}`}
          icon={isRulePaused(rule) ? <Play className="size-4" /> : <Pause className="size-4" />}
          disabled={busyId === rule.id}
          aria-busy={busyId === rule.id || undefined}
          onClick={() => toggle(rule)}
        />
      )}
      <IconButton label={`Edit ${rule.name}`} icon={<Pencil className="size-4" />} onClick={() => openDialog('edit', rule)} />
      <IconButton label={`Delete ${rule.name}`} tone="danger" icon={<Trash2 className="size-4" />} onClick={() => openDialog('delete', rule)} />
    </span>
  )

  // Columns follow the Figma "All Salary Rules" table. Priority is kept
  // first because rules run in that order (the API sorts by it).
  const columns: Column<SplitRule>[] = [
    { key: 'priority', header: 'Priority', render: (r) => <span className="tabular-nums">{r.priority ?? '—'}</span> },
    {
      key: 'name',
      header: 'Rule Name',
      render: (r) => (
        <span className="flex flex-wrap items-center gap-2">
          <Link to={rulePath(r)} className="text-ink hover:text-primary hover:underline">
            {r.name}
          </Link>
          {r.status && !isRuleActive(r) && <StatusBadge status={r.status} />}
        </span>
      ),
    },
    { key: 'destination', header: 'Destination', render: (r) => <DestinationCell rule={r} /> },
    { key: 'allocation', header: 'Method', render: (r) => <span className="tabular-nums">{allocationLabel(r) ?? '—'}</span> },
    { key: 'created', header: 'Date Created', render: (r) => (r.createdAt ? formatDateTime(r.createdAt) : '—') },
    {
      key: 'month',
      header: 'Allocated This Month',
      render: (r) => (r.allocatedThisMonth !== null ? <span className="font-medium tabular-nums">{formatNaira(r.allocatedThisMonth)}</span> : <span className="text-subtle-ink">—</span>),
    },
    { key: 'actions', header: 'Action', render: actions },
  ]

  const data = rules.data

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Split Rules"
        actions={
          <Button size="lg" leftIcon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setCreating(true)}>
            Add New Rule
          </Button>
        }
      />

      {kycApproved === false && (
        <Alert tone="info" title="Splits are on hold until your identity is verified">
          <span className="flex items-start gap-2">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Your rules will not run until verification is approved.{' '}
              <Link to="/onboarding" className="font-medium text-primary hover:underline">
                Check verification
              </Link>
            </span>
          </span>
        </Alert>
      )}
      {notice && (
        <Alert
          tone="success"
          action={
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setNotice(undefined)
                navigate('.', { replace: true, state: null })
              }}
            >
              Dismiss
            </Button>
          }
        >
          {notice}
        </Alert>
      )}
      {actionError && <Alert tone="error">{actionError}</Alert>}

      <div className="flex flex-col gap-6 rounded-[2rem] border border-border bg-surface p-3 sm:p-4">
      <RulesSummary summary={summary.data} loading={summary.loading} error={summary.error} onRetry={summary.reload} />

      <section aria-labelledby="rules-heading" className="flex flex-col gap-3 rounded-3xl border border-border bg-canvas p-2">
        <div className="flex flex-col gap-3 px-3 pt-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 id="rules-heading" className="text-lg text-ink">
              All Salary Rules
            </h2>
            <p className="text-xs text-muted">Rules run in priority order. Priority 1 runs first.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="sm:w-56">
            <TextInput
              label="Search rules"
              hideLabel
              type="search"
              leading={<Search className="size-4" />}
              placeholder="Search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <Tabs
            items={[
              { value: 'all', label: 'All' },
              { value: 'active', label: 'Active' },
              { value: 'paused', label: 'Paused' },
            ]}
            value={status}
            onChange={(next) => {
              setStatus(next)
              setPage(1)
            }}
            label="Filter rules by status"
            className="self-start bg-surface"
          />
          </div>
        </div>

        {rules.loading && !data ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Loading rules">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16 rounded-card" />
            ))}
          </div>
        ) : rules.error && !data ? (
          <Card>
            <ErrorState title="We could not load your rules" description="Please try again." onRetry={rules.reload} />
          </Card>
        ) : data && data.items.length === 0 ? (
          <Card>
            {filtered ? (
              <EmptyState
                icon={<Search className="size-6" />}
                title="No rule matches"
                description={search ? `Nothing matches "${search}"${status !== 'all' ? ` among ${status} rules` : ''}.` : `You have no ${status} rules.`}
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setQuery('')
                      setStatus('all')
                      setPage(1)
                    }}
                  >
                    Clear search and filter
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={<Split className="size-6" />}
                title="No split rules yet"
                description="Create a rule to move part of each salary into a wallet or send it to a beneficiary automatically."
                action={
                  <Button leftIcon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setCreating(true)}>
                    Create your first rule
                  </Button>
                }
              />
            )}
          </Card>
        ) : data ? (
          <div className={cn('flex flex-col gap-4', rules.loading && 'opacity-60')} aria-busy={rules.loading || undefined}>
            {rules.error && (
              <p role="alert" className="text-sm text-danger">
                These results could not be refreshed. Showing the previous results.
              </p>
            )}
            <DataTable
              caption="Split rules in priority order"
              columns={columns}
              rows={data.items}
              getRowKey={(r) => r.id}
              renderMobileRow={(r) => (
                <div className="flex flex-col gap-2">
                  <div className="flex items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-primary tabular-nums">
                      <span className="sr-only">Priority </span>
                      {r.priority ?? '–'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link to={rulePath(r)} className="block truncate font-medium text-ink hover:text-primary hover:underline">
                        {r.name}
                      </Link>
                      <p className="truncate text-xs text-muted">
                        {destinationTypeLabel(r.destinationType)}: {r.destinationName ?? 'Not available'}
                      </p>
                      <p className="text-xs text-muted">
                        <span className="font-medium text-ink tabular-nums">{allocationLabel(r) ?? '—'}</span> · {methodLabel(r.method)}
                      </p>
                    </div>
                    {r.status && <StatusBadge status={r.status} />}
                  </div>
                  {actions(r)}
                </div>
              )}
            />
            <div className="flex flex-col gap-2 px-3 pb-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted">
                Showing {data.items.length}
                {data.total != null ? ` of ${data.total}` : ''} rule{(data.total ?? data.items.length) === 1 ? '' : 's'}
              </p>
              {(page > 1 || data.hasNext) && (
                <Pagination label="Rules pages" page={page} hasNext={data.hasNext} total={data.total} pageSize={RULES_PAGE_SIZE} loading={rules.loading} onChange={setPage} />
              )}
            </div>
          </div>
        ) : null}
      </section>
      </div>

      <CreateRuleModal
        open={creating}
        onClose={() => setCreating(false)}
        kycApproved={kycApproved}
        onCreated={(_rule, name) => {
          setCreating(false)
          setCreatedName(name)
          refresh()
        }}
      />
      <SuccessModal
        open={createdName !== null}
        onClose={() => setCreatedName(null)}
        title="Split Rule Created"
        message={createdName ? `"${createdName}" has been created successfully.` : ''}
        actions={
          <>
            <Button variant="secondary" onClick={() => setCreatedName(null)}>
              Close
            </Button>
            <Button onClick={() => navigate('/')}>Go Home</Button>
          </>
        }
      />
      {target && (
        <>
          <EditRuleModal
            open={dialog === 'edit'}
            onClose={() => setDialog(null)}
            rule={target}
            onSaved={() => {
              setDialog(null)
              refresh('Rule updated.')
            }}
          />
          <DeleteRuleModal
            open={dialog === 'delete'}
            onClose={() => setDialog(null)}
            rule={target}
            onPauseInstead={() => {
              setDialog(null)
              void toggle(target)
            }}
            onDeleted={() => {
              setDialog(null)
              refresh(`"${target.name}" was deleted.`)
            }}
          />
        </>
      )}
    </div>
  )
}
