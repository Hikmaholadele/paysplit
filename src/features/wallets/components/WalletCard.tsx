import { ChevronRight, Split } from 'lucide-react'
import { Link } from 'react-router'
import { StatusBadge } from '../../../components/ui/Badge'
import { formatNaira } from '../../../utils/money'
import { formatDate } from '../../dashboard/dates'
import { swatch } from '../colours'
import type { Wallet } from '../types'
import { TargetProgress } from './TargetProgress'
import { WalletIcon } from './WalletIcon'

/** Wallet summary card linking to its detail page. */
export function WalletCard({ wallet }: { wallet: Wallet }) {
  return (
    <Link
      to={`/destinations/wallets/${encodeURIComponent(wallet.id)}`}
      className="group flex flex-col gap-4 rounded-card border border-border bg-surface p-5 transition-shadow hover:shadow-md"
      style={{ borderTopColor: swatch(wallet.accentColor), borderTopWidth: 4 }}
    >
      <div className="flex items-start gap-3">
        <WalletIcon colour={wallet.accentColor} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-medium text-ink">{wallet.name}</h3>
          <p className="truncate text-sm text-muted">{wallet.categoryName ?? 'No category'}</p>
        </div>
        <ChevronRight className="size-5 shrink-0 text-subtle-ink group-hover:text-ink" aria-hidden="true" />
      </div>
      <div>
        <p className="text-xs text-muted">Balance</p>
        <p className="text-2xl font-semibold tracking-tight text-ink tabular-nums">{formatNaira(wallet.balance)}</p>
      </div>
      {wallet.targetAmount !== null ? (
        <TargetProgress balance={wallet.balance} target={wallet.targetAmount} progress={wallet.progress} colour={swatch(wallet.accentColor)} />
      ) : (
        <p className="text-xs text-muted">No target set</p>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted">
        {wallet.rule ? (
          <span className="flex items-center gap-1.5">
            <Split className="size-3.5" aria-hidden="true" />
            {wallet.rule.name ?? 'Split rule'}
            {wallet.rule.status && <StatusBadge status={wallet.rule.status} />}
          </span>
        ) : (
          <span>No split rule</span>
        )}
        {wallet.createdAt && <span>Created {formatDate(wallet.createdAt)}</span>}
      </div>
    </Link>
  )
}
