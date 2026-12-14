import { Receipt, Search, Share, SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ensureApiError } from '../../../api/errors'
import { PageHeader } from '../../../components/PageHeader'
import { Button } from '../../../components/ui/Button'
import { ActivityPanel } from '../../../components/ui/ActivityPanel'
import { showingText } from '../../../utils/showing'
import { Tabs } from '../../../components/ui/Tabs'
import { Pagination } from '../../../components/ui/Pagination'
import { Alert, EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { EXPORT_ROW_LIMIT, saveFile, transactionsApi, TX_PAGE_SIZE } from '../api'
import { TransactionDrawer } from '../components/TransactionDrawer'
import { TransactionFiltersBar } from '../components/TransactionFiltersBar'
import { TransactionTable } from '../components/TransactionTable'
import { hasActiveFilters, readFilters, TYPE_TABS, writeFilters } from '../filters'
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
  const advancedCount = [filters.direction !== 'all', filters.status !== '', filters.from !== '', filters.to !== ''].filter(Boolean).length
  const [showMore, setShowMore] = useState(advancedCount > 0)
  const [openId, setOpenId] = useState<string | null>(null)
  const overLimit = data?.total != null && data.total > EXPORT_ROW_LIMIT

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Transactions"
        actions={
          <Button size="lg" leftIcon={<Share className="size-4" aria-hidden="true" />} loading={exporting} onClick={handleExport}>
            Export Statement CSV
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

      <div className="rounded-[2rem] border border-border bg-surface p-2 sm:p-3">
        <ActivityPanel
          id="history-heading"
          title="Transaction & Splits History"
          search={{ value: query, onChange: setQuery, label: 'Search transactions by reference, name, narration or category' }}
          filters={
            <>
              <Tabs items={TYPE_TABS} value={filters.type} onChange={(type) => update({ type })} label="Transaction type" controls="history-panel" className="bg-surface" />
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<SlidersHorizontal className="size-4" aria-hidden="true" />}
                aria-expanded={showMore}
                aria-controls="more-filters"
                onClick={() => setShowMore((open) => !open)}
              >
                Filters{advancedCount > 0 ? ` (${advancedCount})` : ''}
              </Button>
            </>
          }
          summary={data && data.items.length > 0 ? `${showingText(data.items.length, data.total, 'activity entries')}${filtered ? ' matching your filters' : ''}` : ''}
          pagination={
            data && data.items.length > 0 ? (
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
            ) : null
          }
          busy={loading && !!data}
        >
          <div id="history-panel" className="flex flex-col gap-2">
            {showMore && (
              <TransactionFiltersBar
                filters={filters}
                query={query}
                onQueryChange={setQuery}
                onChange={(changes) => {
                  if (changes.search !== undefined) setQuery(changes.search)
                  update(changes)
                }}
              />
            )}
            {loading && !data ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4" role="status" aria-label="Loading transactions">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12" />
                ))}
              </div>
            ) : error && !data ? (
              <div className="rounded-2xl border border-border bg-surface">
                <ErrorState title="We could not load your transactions" description={listError(error)} onRetry={reload} />
              </div>
            ) : data && data.items.length === 0 ? (
              <div className="rounded-2xl border border-border bg-surface">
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
                  <EmptyState icon={<Receipt className="size-6" />} title="No Transaction Yet" description="Salary credits, wallet allocations and beneficiary transfers will appear here." />
                )}
              </div>
            ) : data ? (
              <>
                {error && (
                  <p role="alert" className="px-2 text-sm text-danger">
                    These results could not be refreshed. Showing the previous results.
                  </p>
                )}
                <TransactionTable caption="Transaction history" rows={data.items} backLabel="Back to transactions" onOpen={(tx) => setOpenId(tx.detailId)} />
              </>
            ) : null}
          </div>
        </ActivityPanel>
        <p className="px-3 pt-3 pb-1 text-xs text-subtle-ink">
          Export downloads the transactions that match these filters as CSV, up to {EXPORT_ROW_LIMIT.toLocaleString('en-NG')} rows.
          {overLimit && ` Only the first ${EXPORT_ROW_LIMIT.toLocaleString('en-NG')} of ${data.total?.toLocaleString('en-NG')} will be included; narrow the dates to export the rest.`}
        </p>
      </div>

      <TransactionDrawer id={openId} onClose={() => setOpenId(null)} backLabel="Back to transactions" />
    </div>
  )
}
