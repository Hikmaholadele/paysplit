import { Bell, Menu, Search, UserRound, X } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { Logo } from '../components/Logo'
import { cn } from '../utils/cn'

const navItems = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/transactions', label: 'Transactions' },
  { to: '/destinations', label: 'Destinations' },
  { to: '/split-rules', label: 'Split Rules' },
]

const iconButton =
  'grid size-10 place-items-center rounded-xl border border-border bg-surface text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-primary'

/** Signed-in shell: top navigation on desktop, collapsible menu on mobile. */
export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-surface">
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
                      ? 'border-primary font-semibold text-ink'
                      : 'border-transparent text-muted hover:text-ink',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <button type="button" className={cn(iconButton, 'hidden sm:grid')} aria-label="Search">
              <Search className="size-5" aria-hidden="true" />
            </button>
            <button type="button" className={iconButton} aria-label="Notifications">
              <Bell className="size-5" aria-hidden="true" />
            </button>
            <NavLink to="/settings" className={iconButton} aria-label="Profile and settings">
              <UserRound className="size-5" aria-hidden="true" />
            </NavLink>
            <button
              type="button"
              className={cn(iconButton, 'md:hidden')}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="mobile-nav" aria-label="Main" className="border-t border-border px-4 py-2 md:hidden">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'block rounded-lg px-3 py-3 text-sm',
                    isActive ? 'bg-primary-soft font-semibold text-ink' : 'text-muted',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <Outlet />
      </main>
    </div>
  )
}
