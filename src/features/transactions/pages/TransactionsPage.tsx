import { Download, Receipt, Search } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ensureApiError } from '../../../api/errors'
import { PageHeader } from '../../../components/PageHeader'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Pagination } from '../../../components/ui/Pagination'
import { Alert, EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { cn } from '../../../utils/cn'
import { EXPORT_ROW_LIMIT, saveFile, transactionsApi, TX_PAGE_SIZE } from '../api'
import { TransactionFiltersBar } from '../components/TransactionFiltersBar'
import { TransactionTable } from '../components/TransactionTable'
import { hasActiveFilters, readFilters, writeFilters } from '../filters'
import { exportError, listError } from '../messages'
import type { TxFilters } from '../types'

/**
 * Transaction history (GET /transactions). Filters and page live in the URL,
 * so Back from a transaction returns to the same view. Any filter change
 * goes back to page 1.
 */
export function TransactionsPage() {
  useDocumentTitle('Transactions')
  const [params, setParams] = useSearchParams()
  const { filters, page } = readFilters(params)
  const filterKey = writeFilters(filters).toString()

  const [query, setQuery] = useState(filters.search)
  const debounced = useDebouncedValue(query, 350)
  // If the URL's search changes from outside (Back/Forward), show it in the box.
  const [urlSearch, setUrlSearch] = useState(filters.search)
  if (urlSearch !== filters.search) {
    setUrlSearch(filters.search)
    if (filters.search !== debounced.trim()) setQuery(filters.search)
  }

  /** Applies changes on top of the latest URL state and goes back to page 1. */
  const update = useCallback(
    // window.location is read (not the rendered params) because two changes can land before a re-render.
    (changes: Partial<TxFilters>) => setParams(writeFilters({ ...readFilters(new URLSearchParams(window.location.search)).filters, ...changes }, 1), { replace: true }),
    [setParams],
  )

  // Apply the typed search once it settles. Only a new debounced value counts,
  // so clearing the filters is not undone by an older search still in flight.
  const lastDebounced = useRef(debounced)
  useEffect(() => {
    if (debounced === lastDebounced.current) return
    lastDebounced.current = debounced
    if (debounced.trim() !== filters.search) update({ search: debounced })
  }, [debounced, filters.search, update])

  const loader = useCallback(() => transactionsApi.list(readFilters(new URLSearchParams(filterKey)).filters, page), [filterKey, page])
  const { data, error, loading, reload } = useResource(loader)

  const [exporting, setExporting] = useState(false)
  const [exportMessage, setExportMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  async function handleExport() {
    setExporting(true)
    setExportMessage(null)
    try {
      const file = await transactionsApi.exportCsv(filters)
      saveFile(file)
      setExportMessage({ tone: 'success', text: `Your statement was downloaded as ${file.filename}.` })
    } catch (err) {
      setExportMessage({ tone: 'error', text: exportError(ensureApiError(err)) })
    } finally {
      setExporting(false)
    }
  }

  const filtered = hasActiveFilters(filters)
  const overLimit = data?.total != null && data.total > EXPORT_ROW_LIMIT

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Transactions"
        description="Salary credits, wallet allocations and beneficiary transfers."
        actions={
          <Button variant="secondary" leftIcon={<Download className="size-4" aria-hidden="true" />} loading={exporting} onClick={handleExport}>
            Export CSV
          </Button>
        }
      />

      {exportMessage && (
        <Alert
          tone={exportMessage.tone}
          action={
            <Button size="sm" variant="ghost" onClick={() => setExportMessage(null)}>
              Dismiss
            </Button>
          }
        >
          {exportMessage.text}
        </Alert>
      )}

      <TransactionFiltersBar
        filters={filters}
        query={query}
        onQueryChange={setQuery}
        onChange={(changes) => {
          if (changes.search !== undefined) setQuery(changes.search)
          update(changes)
        }}
      />

      <section aria-labelledby="history-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="history-heading" className="text-lg font-medium text-ink">
            History
          </h2>
          <p className="text-sm text-muted" aria-live="polite">
            {data?.total != null ? `${data.total.toLocaleString('en-NG')} ${data.total === 1 ? 'transaction' : 'transactions'}${filtered ? ' match your filters' : ''}` : ''}
          </p>
        </div>
        <p className="text-xs text-subtle-ink">
          Export CSV downloads the transactions that match these filters, up to {EXPORT_ROW_LIMIT.toLocaleString('en-NG')} rows.
          {overLimit && ` Only the first ${EXPORT_ROW_LIMIT.toLocaleString('en-NG')} of ${data.total?.toLocaleString('en-NG')} will be included; narrow the dates to export the rest.`}
        </p>

        {loading && !data ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Loading transactions">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 rounded-card" />
            ))}
          </div>
        ) : error && !data ? (
          <Card>
            <ErrorState title="We could not load your transactions" description={listError(error)} onRetry={reload} />
          </Card>
        ) : data && data.items.length === 0 ? (
          <Card>
            {filtered ? (
              <EmptyState
                icon={<Search className="size-6" />}
                title="No transactions match"
                description="Try a different search, filter or date range."
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setQuery('')
                      setParams(new URLSearchParams(), { replace: true })
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={<Receipt className="size-6" />}
                title="No transactions yet"
                description="Salary credits, wallet allocations and beneficiary transfers will appear here."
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
            <TransactionTable caption="Transaction history" rows={data.items} backLabel="Back to transactions" />
            <Pagination
              label="Transaction pages"
              page={page}
              hasNext={data.hasNext}
              total={data.total}
              pageSize={TX_PAGE_SIZE}
              loading={loading}
              onChange={(next) => {
                setParams(writeFilters(readFilters(new URLSearchParams(window.location.search)).filters, next))
                window.scrollTo({ top: 0 })
              }}
            />
          </div>
        ) : null}
      </section>
    </div>
  )
}
