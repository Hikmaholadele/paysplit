import { WalletCards } from 'lucide-react'
import { Link } from 'react-router'
import { buttonClasses } from '../../../components/ui/buttonStyles'
import { Section } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/States'
import { naira } from '../format'
import type { WalletBalance } from '../types'

/** Wallet balances from the dashboard summary. Wallet management is Task 7. */
export function WalletsCard({ wallets }: { wallets: WalletBalance[] }) {
  return (
    <Section
      title="Wallets"
      actions={
        <Link to="/destinations" className={buttonClasses({ variant: 'link', size: 'sm' })}>
          See all
        </Link>
      }
    >
      {wallets.length === 0 ? (
        <EmptyState
          className="py-2"
          icon={<WalletCards className="size-6" />}
          title="No wallet yet"
          description="Wallets hold the parts of your salary you set aside."
          action={
            <Link to="/destinations" className={buttonClasses({ size: 'sm' })}>
              Create a wallet
            </Link>
          }
        />
      ) : (
        <ul className="-my-2 divide-y divide-border">
          {wallets.map((w) => (
            <li key={w.id} className="flex items-center gap-3 py-3">
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-primary"
                style={w.colour ? { backgroundColor: w.colour, color: '#fff' } : undefined}
              >
                <WalletCards className="size-4" />
              </span>
              <span className="min-w-0 flex-1 truncate font-medium text-ink">{w.name}</span>
              <span className="shrink-0 font-semibold text-ink tabular-nums">{naira(w.balance)}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
