import { ChevronRight, Plus, Search, Split, Users } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { StatusBadge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { DataTable, type Column } from '../../../components/ui/DataTable'
import { Pagination } from '../../../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { Tabs } from '../../../components/ui/Tabs'
import { TextInput } from '../../../components/ui/TextInput'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { useResource } from '../../../hooks/useResource'
import { cn } from '../../../utils/cn'
import { ruleValue } from '../../wallets/ruleLabel'
import { BENEFICIARY_PAGE_SIZE, beneficiariesApi } from '../api'
import { maskedAccount } from '../format'
import type { Beneficiary, BeneficiaryStatusFilter } from '../types'
import { BeneficiaryAvatar } from './BeneficiaryAvatar'

interface Props {
  onAdd: () => void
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
export function BeneficiaryList({ onAdd }: Props) {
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

  const columns: Column<Beneficiary>[] = [
    {
      key: 'name',
      header: 'Beneficiary',
      render: (b) => (
        <span className="flex items-center gap-3">
          <BeneficiaryAvatar name={b.name} />
          <span className="min-w-0">
            <Link to={detailPath(b)} className="block truncate font-medium text-ink hover:text-primary hover:underline">
              {b.name}
            </Link>
            <span className="block truncate text-xs text-muted">{b.narration ?? 'No narration'}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'account',
      header: 'Bank account',
      render: (b) => (
        <span>
          <span className="block">{b.bankName ?? NA}</span>
          <span className="block text-xs text-muted tabular-nums">{maskedAccount(b) ?? 'Account not available'}</span>
        </span>
      ),
    },
    { key: 'category', header: 'Category', render: (b) => b.categoryName ?? NA },
    { key: 'rule', header: 'Split rule', render: (b) => <RuleSummary beneficiary={b} /> },
    { key: 'status', header: 'Status', render: (b) => (b.status ? <StatusBadge status={b.status} /> : NA) },
    {
      key: 'open',
      header: 'Actions',
      hideHeader: true,
      align: 'right',
      render: (b) => (
        <Link to={detailPath(b)} className="inline-flex size-9 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-ink">
          <ChevronRight className="size-5" aria-hidden="true" />
          <span className="sr-only">View {b.name}</span>
        </Link>
      ),
    },
  ]

  return (
    <section aria-labelledby="beneficiaries-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="beneficiaries-heading" className="text-lg font-medium text-ink">
          Your beneficiaries {data?.total != null && <span className="text-muted">({data.total})</span>}
        </h2>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="md:w-80">
          <TextInput
            label="Search beneficiaries"
            hideLabel
            type="search"
            leading={<Search className="size-4" />}
            placeholder="Search name, bank or last digits"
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
          label="Filter beneficiaries by status"
          className="self-start"
        />
      </div>

      {loading && !data ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Loading beneficiaries">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 rounded-card" />
          ))}
        </div>
      ) : error && !data ? (
        <Card>
          <ErrorState title="We could not load your beneficiaries" description="Please try again." onRetry={reload} />
        </Card>
      ) : data && data.items.length === 0 ? (
        <Card>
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
        </Card>
      ) : data ? (
        <div className={cn('flex flex-col gap-4', loading && 'opacity-60')} aria-busy={loading || undefined}>
          {error && (
            <p role="alert" className="text-sm text-danger">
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
                    {maskedAccount(b) && <span className="tabular-nums">{maskedAccount(b)}</span>}
                    {b.bankName && <span>{maskedAccount(b) ? ' · ' : ''}{b.bankName}</span>}
                    {!b.bankName && !maskedAccount(b) && 'Account details not available'}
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
          <Pagination
            label="Beneficiaries pages"
            page={page}
            hasNext={data.hasNext}
            total={data.total}
            pageSize={BENEFICIARY_PAGE_SIZE}
            loading={loading}
            onChange={setPage}
          />
        </div>
      ) : null}
    </section>
  )
}
