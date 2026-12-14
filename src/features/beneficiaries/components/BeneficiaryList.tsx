import { Eye, Pencil, Plus, Search, Split, Trash2, Users } from 'lucide-react'
import { useCallback, useId, useState } from 'react'
import { Link } from 'react-router'
import { StatusBadge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { ActivityPanel } from '../../../components/ui/ActivityPanel'
import { showingText } from '../../../utils/showing'
import { DataTable, type Column } from '../../../components/ui/DataTable'
import { Pagination } from '../../../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { Tabs } from '../../../components/ui/Tabs'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { useResource } from '../../../hooks/useResource'
import { ruleValue } from '../../wallets/ruleLabel'
import { BENEFICIARY_PAGE_SIZE, beneficiariesApi } from '../api'
import { maskedAccount } from '../format'
import type { Beneficiary, BeneficiaryStatusFilter } from '../types'
import type { Category } from '../../wallets/types'
import { CategoryPill } from '../../transactions/components/TxDestination'
import { DeleteBeneficiaryModal } from './DeleteBeneficiaryModal'
import { EditBeneficiaryModal } from './EditBeneficiaryModal'
import { BeneficiaryAvatar } from './BeneficiaryAvatar'

interface Props {
  onAdd: () => void
  categories: Category[] | undefined
  categoriesError: boolean
  onRetryCategories: () => void
  /** Called after an edit or delete made from the row actions. */
  onChanged: (notice: string) => void
}

const NA = <span className="text-subtle-ink">Not available</span>

function RuleSummary({ beneficiary }: { beneficiary: Beneficiary }) {
  const rule = beneficiary.rule
  if (!rule) return <span className="text-subtle-ink">No split rule</span>
  const value = ruleValue(rule)
  return (
    <span className="inline-flex items-center gap-1.5">
      <Split className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
      <span>{[rule.name ?? 'Linked rule', value].filter(Boolean).join(' · ')}</span>
    </span>
  )
}

const detailPath = (b: Beneficiary) => `/destinations/beneficiaries/${encodeURIComponent(b.id)}`

/**
 * Beneficiaries tab (GET /beneficiaries): search by name, bank or last digits,
 * filter by status (all | active | paused) and page through results.
 */
export function BeneficiaryList({ onAdd, categories, categoriesError, onRetryCategories, onChanged }: Props) {
  const headingId = useId()
  const [editing, setEditing] = useState<Beneficiary | null>(null)
  const [deleting, setDeleting] = useState<Beneficiary | null>(null)
  const [query, setQuery] = useState('')
  const search = useDebouncedValue(query.trim(), 350)
  const [status, setStatus] = useState<BeneficiaryStatusFilter>('all')
  const [page, setPage] = useState(1)
  // Reset to page 1 whenever the search term settles on something new.
  const [lastSearch, setLastSearch] = useState(search)
  if (lastSearch !== search) {
    setLastSearch(search)
    setPage(1)
  }
  const loader = useCallback(() => beneficiariesApi.list({ page, status, search }), [page, status, search])
  const { data, error, loading, reload } = useResource(loader)
  const filtered = search !== '' || status !== 'all'

  const actionCls = 'inline-flex size-9 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-ink'
  const columns: Column<Beneficiary>[] = [
    {
      key: 'name',
      header: 'Recipient Identity',
      render: (b) => (
        <span className="flex items-center gap-3">
          <BeneficiaryAvatar name={b.name} />
          <Link to={detailPath(b)} className="min-w-0 truncate text-ink hover:text-primary hover:underline">
            {b.name}
          </Link>
          {b.status && b.status !== 'active' && <StatusBadge status={b.status} />}
        </span>
      ),
    },
    { key: 'bank', header: 'Bank Name', render: (b) => b.bankName ?? NA },
    { key: 'account', header: 'Account Number', render: (b) => <span className="tabular-nums">{maskedAccount(b) ?? NA}</span> },
    { key: 'category', header: 'Category', render: (b) => (b.categoryName ? <CategoryPill>{b.categoryName}</CategoryPill> : NA) },
    { key: 'rule', header: 'Split Rule', render: (b) => <RuleSummary beneficiary={b} /> },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (b) => (
        <span className="inline-flex items-center gap-0.5">
          <Link to={detailPath(b)} className={actionCls}>
            <Eye className="size-4" aria-hidden="true" />
            <span className="sr-only">View {b.name}</span>
          </Link>
          <button type="button" className={actionCls} onClick={() => setEditing(b)}>
            <Pencil className="size-4" aria-hidden="true" />
            <span className="sr-only">Edit {b.name}</span>
          </button>
          <button type="button" className="inline-flex size-9 items-center justify-center rounded-full text-coral hover:bg-danger-soft" onClick={() => setDeleting(b)}>
            <Trash2 className="size-4" aria-hidden="true" />
            <span className="sr-only">Delete {b.name}</span>
          </button>
        </span>
      ),
    },
  ]

  return (
    <>
      <ActivityPanel
        id={headingId}
        title="All Beneficiary"
        search={{ value: query, onChange: setQuery, label: 'Search beneficiaries by name, bank or last digits' }}
        filters={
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
            label="Filter beneficiaries by status"
            className="bg-surface"
          />
        }
        summary={data ? showingText(data.items.length, data.total, 'beneficiaries') : ''}
        pagination={
          data && data.items.length > 0 ? (
            <Pagination label="Beneficiaries pages" page={page} hasNext={data.hasNext} total={data.total} pageSize={BENEFICIARY_PAGE_SIZE} loading={loading} onChange={setPage} />
          ) : null
        }
        busy={loading && !!data}
      >
        {loading && !data ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4" role="status" aria-label="Loading beneficiaries">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : error && !data ? (
          <div className="rounded-2xl border border-border bg-surface">
            <ErrorState title="We could not load your beneficiaries" description="Please try again." onRetry={reload} />
          </div>
        ) : data && data.items.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface">
            {filtered ? (
              <EmptyState
                icon={<Search className="size-6" />}
                title="No beneficiary matches"
                description={search ? `Nothing matches "${search}"${status !== 'all' ? ` among ${status} beneficiaries` : ''}.` : `You have no ${status} beneficiaries.`}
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
                icon={<Users className="size-6" />}
                title="No beneficiary yet"
                description="Add the people you support, such as family members, so part of each salary goes to them automatically."
                action={
                  <Button leftIcon={<Plus className="size-4" aria-hidden="true" />} onClick={onAdd}>
                    Add a beneficiary
                  </Button>
                }
              />
            )}
          </div>
        ) : data ? (
          <div className="flex flex-col gap-2">
            {error && (
              <p role="alert" className="px-2 text-sm text-danger">
                These results could not be refreshed. Showing the previous results.
              </p>
            )}
            <DataTable
              caption="Beneficiaries"
              columns={columns}
              rows={data.items}
              getRowKey={(b) => b.id}
              renderMobileRow={(b) => (
                <Link to={detailPath(b)} className="-m-1 flex items-center gap-3 rounded-control p-1 hover:bg-subtle">
                  <BeneficiaryAvatar name={b.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{b.name}</p>
                    <p className="truncate text-xs text-muted">
                      {[b.bankName, maskedAccount(b)].filter(Boolean).join(' · ') || 'Account details not available'}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {b.categoryName && `${b.categoryName} · `}
                      {b.rule ? [b.rule.name ?? 'Linked rule', ruleValue(b.rule)].filter(Boolean).join(' · ') : 'No split rule'}
                    </p>
                  </div>
                  {b.status && <StatusBadge status={b.status} />}
                </Link>
              )}
            />
          </div>
        ) : null}
      </ActivityPanel>

      {editing && (
        <EditBeneficiaryModal
          open
          onClose={() => setEditing(null)}
          beneficiary={editing}
          categories={categories}
          categoriesError={categoriesError}
          onRetryCategories={onRetryCategories}
          onSaved={() => {
            setEditing(null)
            onChanged(`${editing.name} was updated.`)
            reload()
          }}
        />
      )}
      {deleting && (
        <DeleteBeneficiaryModal
          open
          onClose={() => setDeleting(null)}
          beneficiary={deleting}
          onDeleted={() => {
            setDeleting(null)
            onChanged(`${deleting.name} was deleted.`)
            reload()
          }}
        />
      )}
    </>
  )
}
