import { ChevronRight, WalletCards } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { swatch } from '../../wallets/colours'
import { WalletIcon } from '../../wallets/components/WalletIcon'
import { naira } from '../format'
import type { WalletBalance } from '../types'

interface Props {
  wallets: WalletBalance[]
  hidden: boolean
  onCreateWallet: () => void
}

/** Wallet balances from the dashboard summary, as tinted rows in the wallet's accent colour (Figma "Wallets" card). */
export function WalletsCard({ wallets, hidden, onCreateWallet }: Props) {
  return (
    <section aria-labelledby="wallets-title" className="flex flex-col rounded-3xl border border-border bg-canvas p-2">
      <div className="flex items-center justify-between px-4 pt-3 pb-4">
        <h2 id="wallets-title" className="text-lg text-ink">
          Wallets
        </h2>
        <Link to="/destinations" aria-label="See all wallets" className="grid size-8 place-items-center rounded-full text-muted hover:bg-subtle hover:text-ink">
          <ChevronRight className="size-5" aria-hidden="true" />
        </Link>
      </div>
      {wallets.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface px-4 py-8 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-brand-soft text-primary" aria-hidden="true">
            <WalletCards className="size-6" />
          </span>
          <p className="font-medium text-ink">No wallet yet</p>
          <p className="text-sm text-muted">You have no wallet to display yet. Create a wallet.</p>
          <Button size="sm" className="mt-2" onClick={onCreateWallet}>
            Create Wallet
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {wallets.map((w) => {
            const colour = swatch(w.colour)
            return (
              <li key={w.id}>
                <Link
                  to={w.apiId ? `/destinations/wallets/${encodeURIComponent(w.apiId)}` : '/destinations'}
                  className="flex items-center gap-3 rounded-2xl px-4 py-3 hover:brightness-95"
                  style={{ backgroundColor: `color-mix(in srgb, ${colour} 10%, white)` }}
                >
                  <WalletIcon colour={w.colour} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{w.name}</span>
                    {w.category && <span className="block truncate text-xs text-muted">{w.category}</span>}
                  </span>
                  <span className="shrink-0 text-lg font-medium text-ink tabular-nums">{hidden ? '₦ ••••' : naira(w.balance)}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
