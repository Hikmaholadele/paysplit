import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { formatNaira } from '../../../utils/money'
import { formatDate } from '../../dashboard/dates'
import { swatch } from '../colours'
import type { Wallet } from '../types'
import { TargetProgress } from './TargetProgress'
import { WalletIcon } from './WalletIcon'

/** Web Design wallet card: tinted with the accent colour, goal bar, created date and "View wallet". */
export function WalletCard({ wallet }: { wallet: Wallet }) {
  const colour = swatch(wallet.accentColor)
  return (
    <article
      className="flex h-full flex-col gap-6 rounded-3xl border border-border p-5 sm:p-6"
      style={{ backgroundImage: `linear-gradient(180deg, color-mix(in srgb, ${colour} 12%, white) 0%, #fff 100%)` }}
    >
      <div className="flex flex-wrap items-start gap-3">
        <WalletIcon colour={wallet.accentColor} category={wallet.categoryName} />
        <div className="min-w-32 flex-1">
          <h3 className="line-clamp-2 text-lg break-words text-ink">{wallet.name}</h3>
          <p className="truncate text-sm text-muted">{wallet.categoryName ?? 'No category'}</p>
        </div>
        <p className="text-2xl tracking-tight text-ink tabular-nums">{formatNaira(wallet.balance, { decimals: false })}</p>
      </div>
      {wallet.targetAmount !== null ? (
        <TargetProgress balance={wallet.balance} target={wallet.targetAmount} progress={wallet.progress} />
      ) : (
        <p className="text-sm text-muted">No target set</p>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-gray-300 pt-4 text-sm">
        <span className="text-muted">{wallet.createdAt ? <>Created: {formatDate(wallet.createdAt)}</> : wallet.rule ? `Rule: ${wallet.rule.name ?? 'linked'}` : 'No split rule'}</span>
        <Link
          to={`/destinations/wallets/${encodeURIComponent(wallet.id)}`}
          className="inline-flex items-center gap-1 font-medium text-ink hover:text-primary hover:underline"
        >
          View wallet <ArrowRight className="size-4" aria-hidden="true" />
          <span className="sr-only">: {wallet.name}</span>
        </Link>
      </div>
    </article>
  )
}
