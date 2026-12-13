import { ArrowLeft, ArrowUpRight, Pencil, Split, Trash2, WalletCards } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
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
import { kycApi } from '../../onboarding/api'
import { walletsApi, type WalletTxFilter } from '../api'
import { swatch } from '../colours'
import { DeleteWalletModal } from '../components/DeleteWalletModal'
import { MoveFundsModal } from '../components/MoveFundsModal'
import { TargetProgress } from '../components/TargetProgress'
import { WalletActivity } from '../components/WalletActivity'
import { WalletFormModal } from '../components/WalletFormModal'
import { WalletIcon } from '../components/WalletIcon'
import type { LinkedRule } from '../types'
import { useWalletOptions } from '../useWalletOptions'

const loadKyc = () => kycApi.status()

function ruleValue(rule: LinkedRule): string | null {
  if (rule.value === null) return null
  const method = (rule.method ?? '').toLowerCase()
  if (method.includes('percent')) return `${rule.value}% of salary`
  if (method.includes('fix') || method.includes('amount')) return formatNaira(rule.value)
  return String(rule.value)
}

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
  const loadTx = useCallback((page: number, filter: WalletTxFilter) => walletsApi.transactions(id, page, filter), [id])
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
  const colour = swatch(w.accentColor)

  return (
    <div className="flex flex-col gap-6">
      {back}
      {notice && <Alert tone="success">{notice}</Alert>}

      <Card className="flex flex-col gap-6" style={{ borderTopColor: colour, borderTopWidth: 4 }}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-4">
            <WalletIcon colour={w.accentColor} size="lg" />
            <div>
              <h1 className="text-2xl font-medium tracking-tight text-ink">{w.name}</h1>
              <p className="text-sm text-muted">{w.categoryName ?? 'No category'}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" leftIcon={<Pencil className="size-4" aria-hidden="true" />} onClick={() => setDialog('edit')}>
              Edit
            </Button>
            <Button variant="secondary" size="sm" leftIcon={<Trash2 className="size-4" aria-hidden="true" />} onClick={() => setDialog('delete')}>
              Delete
            </Button>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-sm text-muted">Available balance</p>
              <p className="text-3xl font-semibold tracking-tight text-ink tabular-nums">{formatNaira(w.balance)}</p>
            </div>
            {w.targetAmount !== null ? (
              <TargetProgress balance={w.balance} target={w.targetAmount} progress={w.progress} colour={colour} />
            ) : (
              <p className="text-sm text-muted">No target set.</p>
            )}
            <p className="text-xs text-muted">Targets are goals only. They do not lock money in the wallet.</p>
            <div className="flex flex-col gap-2">
              <Button
                className="self-start"
                leftIcon={<ArrowUpRight className="size-4" aria-hidden="true" />}
                disabled={!!moveBlocked}
                aria-describedby={moveBlocked ? 'move-blocked' : undefined}
                onClick={() => setDialog('move')}
              >
                Move to salary account
              </Button>
              {moveBlocked && (
                <p id="move-blocked" className="text-sm text-muted">
                  {moveBlocked}
                </p>
              )}
            </div>
          </div>

          <dl className="grid grid-cols-2 content-start gap-4 text-sm">
            <Detail label="Total allocated" value={w.totalAllocated !== null ? formatNaira(w.totalAllocated) : null} />
            <Detail label="Total moved back" value={w.totalMovedBack !== null ? formatNaira(w.totalMovedBack) : null} />
            <Detail label="Created" value={w.createdAt ? formatDate(w.createdAt) : null} />
            <Detail label="Last modified" value={w.updatedAt ? formatDate(w.updatedAt) : null} />
            <div className="col-span-2 rounded-control border border-border p-3">
              <dt className="flex items-center gap-1.5 text-muted">
                <Split className="size-4" aria-hidden="true" /> Split rule
              </dt>
              <dd className="mt-1">
                {w.rule ? (
                  <span className="flex flex-wrap items-center gap-2 text-ink">
                    <span className="font-medium">{w.rule.name ?? 'Linked rule'}</span>
                    {w.rule.status && <StatusBadge status={w.rule.status} />}
                    {w.rule.method && <span className="text-muted">{humanise(w.rule.method)}</span>}
                    {ruleValue(w.rule) && <span className="text-muted">· {ruleValue(w.rule)}</span>}
                  </span>
                ) : (
                  <span className="text-muted">
                    No rule sends money here yet. <Link to="/split-rules" className="text-primary hover:underline">Go to split rules</Link>
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </div>
      </Card>

      <WalletActivity
        key={txKey}
        title="Wallet transactions"
        filters={[
          { value: 'all', label: 'All' },
          { value: 'allocated', label: 'Allocated' },
          { value: 'moved', label: 'Moved' },
        ]}
        load={loadTx}
        emptyText="Money allocated to this wallet and money moved back to salary will appear here."
      />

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

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium text-ink tabular-nums">{value ?? <span className="font-normal text-subtle-ink">Not available</span>}</dd>
    </div>
  )
}
