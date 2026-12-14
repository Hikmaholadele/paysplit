import { ArrowLeft, ArrowUpRight, Pencil, RotateCcw, Split, Trash2, WalletCards } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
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
import { kycApi } from '../../onboarding/api'
import { walletsApi, type WalletTxFilter } from '../api'
import { DeleteWalletModal } from '../components/DeleteWalletModal'
import { MoveFundsModal } from '../components/MoveFundsModal'
import { TargetProgress } from '../components/TargetProgress'
import { WalletActivity } from '../components/WalletActivity'
import { WalletFormModal } from '../components/WalletFormModal'
import { WalletIcon } from '../components/WalletIcon'
import { ruleValue } from '../ruleLabel'
import { useWalletOptions } from '../useWalletOptions'

const loadKyc = () => kycApi.status()

/** Wallet detail (GET /wallets/{id}) with edit, delete, move funds and transactions. */
export function WalletDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const load = useCallback(() => walletsApi.get(id), [id])
  const wallet = useResource(load)
  const kyc = useResource(loadKyc)
  const { categories, colourOptions } = useWalletOptions()
  const [dialog, setDialog] = useState<'edit' | 'delete' | 'move' | null>(null)
  const [notice, setNotice] = useState<string>()
  const [txKey, setTxKey] = useState(0)
  const loadTx = useCallback((page: number, filter: WalletTxFilter, search: string) => walletsApi.transactions(id, page, filter, search), [id])
  const w = wallet.data
  useDocumentTitle(w ? w.name : 'Wallet')

  const back = (
    <Link to="/destinations" className={buttonClasses({ variant: 'link', size: 'sm', className: 'self-start' })}>
      <ArrowLeft className="size-4" aria-hidden="true" /> Back to destinations
    </Link>
  )

  if (wallet.loading && !w) {
    return (
      <div className="flex flex-col gap-6" role="status" aria-label="Loading wallet">
        {back}
        <Skeleton className="h-64 rounded-card" />
        <Skeleton className="h-48 rounded-card" />
      </div>
    )
  }
  if (!w) {
    const notFound = wallet.error?.status === 404
    return (
      <div className="flex flex-col gap-6">
        {back}
        <Card>
          {notFound ? (
            <EmptyState icon={<WalletCards className="size-6" />} title="Wallet not found" description="It may have been deleted." action={<Link to="/destinations" className={buttonClasses({ size: 'sm' })}>See your wallets</Link>} />
          ) : (
            <ErrorState title="We could not load this wallet" description="Please try again." onRetry={wallet.reload} />
          )}
        </Card>
      </div>
    )
  }

  const kycApproved = kyc.data?.overall === 'approved'
  const moveBlocked = w.balance <= 0 ? 'This wallet is empty, so there is nothing to move.' : kyc.data && !kycApproved ? 'Moving money back to salary unlocks once your identity is verified.' : null

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Destinations" titleAs="p" trail={[{ label: 'Destinations', to: '/destinations' }]} current={w.name} />
      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="flex flex-col gap-5 rounded-[2rem] border border-border bg-surface p-3 sm:p-4">
        <div className="flex flex-col gap-3 px-1 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/destinations" className="grid size-9 shrink-0 place-items-center rounded-full text-ink hover:bg-subtle">
              <ArrowLeft className="size-5" aria-hidden="true" />
              <span className="sr-only">Back to destinations</span>
            </Link>
            <WalletIcon colour={w.accentColor} category={w.categoryName} size="sm" />
            <div className="min-w-0">
              <h1 className="truncate text-xl text-ink sm:text-2xl">{w.name}</h1>
              <p className="truncate text-sm text-muted">{w.categoryName ?? 'No category'}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" leftIcon={<Pencil className="size-4" aria-hidden="true" />} onClick={() => setDialog('edit')}>
              Edit Wallet
            </Button>
            <Button variant="ghost" size="sm" leftIcon={<Trash2 className="size-4" aria-hidden="true" />} onClick={() => setDialog('delete')}>
              Delete
            </Button>
            <Button
              leftIcon={<ArrowUpRight className="size-4" aria-hidden="true" />}
              disabled={!!moveBlocked}
              aria-describedby={moveBlocked ? 'move-blocked' : undefined}
              onClick={() => setDialog('move')}
            >
              Move to salary account
            </Button>
          </div>
        </div>
        {moveBlocked && (
          <p id="move-blocked" className="px-1 text-sm text-muted sm:text-right">
            {moveBlocked}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Available Balance" value={formatNaira(w.balance, { decimals: false })} footer="Available in wallet" />
          <StatCard label="Total Allocated" value={w.totalAllocated !== null ? formatNaira(w.totalAllocated, { decimals: false }) : null} footer="Cumulative salary split" />
          <StatCard label="Total Moved back" value={w.totalMovedBack !== null ? formatNaira(w.totalMovedBack, { decimals: false }) : null} footer="Transferred to main salary" />
          <StatCard label="Goal Progress Target" value={null} footer={w.targetAmount !== null ? 'Targets are goals only; money is never locked.' : undefined}>
            {w.targetAmount !== null ? (
              <TargetProgress balance={w.balance} target={w.targetAmount} progress={w.progress} />
            ) : (
              <p className="text-sm text-muted">No target set. Edit the wallet to add one.</p>
            )}
          </StatCard>
        </div>

        <section aria-labelledby="linked-rule-heading" className="flex flex-col gap-3">
          <h2 id="linked-rule-heading" className="px-1 pt-2 text-lg text-ink">
            Linked Rule
          </h2>
          <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            {w.rule ? (
              <>
                <div>
                  <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                    Allocation Method/Value
                    {w.rule.name && <span className="text-ink">· {w.rule.name}</span>}
                    {w.rule.status && <StatusBadge status={w.rule.status} />}
                  </p>
                  <p className="mt-1 text-xl font-semibold text-ink">
                    {ruleValue(w.rule) ?? (w.rule.method ? humanise(w.rule.method) : 'Not available')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {w.updatedAt && <span className="text-sm text-muted">Last Modified: {formatDate(w.updatedAt)}</span>}
                  {w.rule.id && (
                    <Link to={`/split-rules/${encodeURIComponent(w.rule.id)}`} className={buttonClasses({ variant: 'outline', size: 'sm' })}>
                      <RotateCcw className="size-4" aria-hidden="true" /> Reconfigure Rule
                    </Link>
                  )}
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-muted">No rule sends money to this wallet yet.</p>
                <Link to="/split-rules" className={buttonClasses({ variant: 'outline', size: 'sm' })}>
                  <Split className="size-4" aria-hidden="true" /> Go to split rules
                </Link>
              </>
            )}
          </div>
        </section>

        <WalletActivity
          key={txKey}
          title="Wallet Transaction History"
          filters={[
            { value: 'all', label: 'All' },
            { value: 'allocated', label: 'Allocated' },
            { value: 'moved', label: 'Moved' },
          ]}
          load={loadTx}
          emptyText="Money allocated to this wallet and money moved back to salary will appear here."
        />
      </div>

      <WalletFormModal
        open={dialog === 'edit'}
        onClose={() => setDialog(null)}
        wallet={w}
        categories={categories.data}
        categoriesError={!!categories.error}
        onRetryCategories={categories.reload}
        colours={colourOptions}
        onSaved={() => {
          setDialog(null)
          setNotice('Wallet updated.')
          wallet.reload()
        }}
      />
      <DeleteWalletModal
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        wallet={w}
        canMove={!moveBlocked}
        onMoveFunds={() => setDialog('move')}
        onDeleted={() => navigate('/destinations', { state: { notice: `"${w.name}" was deleted.` } })}
      />
      <MoveFundsModal
        open={dialog === 'move'}
        onClose={() => setDialog(null)}
        wallet={w}
        onMoved={(amount) => {
          setDialog(null)
          setNotice(`${formatNaira(amount)} was moved to your salary account.`)
          wallet.reload()
          setTxKey((k) => k + 1)
        }}
      />
    </div>
  )
}

