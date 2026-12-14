import { ChartColumn, CreditCard, House, ReceiptText, Workflow } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { Logo } from '../components/Logo'
import { AccountMenu } from '../features/auth/components/AccountMenu'
import { NotificationBell } from '../features/notifications/components/NotificationBell'
import { cn } from '../utils/cn'

/** Web Design top navigation labels. */
const navItems = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: House, end: true },
  { to: '/transactions', label: 'Transactions', short: 'History', icon: ReceiptText },
  { to: '/destinations', label: 'Destination', short: 'Destination', icon: CreditCard },
  { to: '/split-rules', label: 'Split Rules', short: 'Split Rules', icon: Workflow },
]

const iconButton =
  'grid size-10 place-items-center rounded-control border border-border bg-surface text-muted hover:bg-subtle hover:text-ink'

/**
 * Signed-in shell. Desktop: top navigation (Web Design). Mobile: floating
 * bottom tab bar with Home, History, Destination and Split Rules (App Design).
 */
export function AppLayout() {
  return (
    <div data-app-shell className="min-h-dvh overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-surface print:hidden">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
          <NavLink to="/" aria-label="PaySplit home">
            <Logo />
          </NavLink>

          <nav aria-label="Main" className="mx-auto hidden h-full md:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center border-b-2 px-4 text-sm transition-colors',
                    isActive
                      ? 'border-brand font-semibold text-ink'
                      : 'border-transparent text-muted hover:text-ink',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <NavLink
              to="/analytics"
              aria-label="Analytics"
              title="Analytics"
              className={({ isActive }) => cn(iconButton, isActive && 'border-brand text-ink')}
            >
              <ChartColumn className="size-5" aria-hidden="true" />
            </NavLink>
            <NotificationBell className={iconButton} />
            <AccountMenu />
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-7xl px-4 pt-6 pb-28 sm:px-6 sm:pt-8 md:pb-8 lg:px-8">
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-3 bottom-3 z-40 rounded-full border border-border bg-surface/95 p-1.5 shadow-lg backdrop-blur md:hidden print:hidden"
      >
        <ul className="grid grid-cols-4 gap-1">
          {navItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-14 flex-col items-center justify-center gap-1 rounded-full px-1 text-xs',
                    isActive ? 'bg-brand-soft font-semibold text-primary' : 'text-muted hover:text-ink',
                  )
                }
              >
                <item.icon className="size-5" aria-hidden="true" />
                {item.short}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
