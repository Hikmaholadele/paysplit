import { Bell, Briefcase, KeyRound, UserRound } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { PageHeader } from '../../../components/PageHeader'
import { cn } from '../../../utils/cn'

const sections = [
  { to: '/settings/profile', label: 'Profile', icon: UserRound },
  { to: '/settings/income', label: 'Salary income', icon: Briefcase },
  { to: '/settings/notifications', label: 'Notification preferences', icon: Bell },
  { to: '/settings/security', label: 'Password & security', icon: KeyRound },
]

/** Settings shell: section links on the left on desktop, a scrolling row on mobile. */
export function SettingsLayout() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" description="Manage your profile, salary income, notifications and password." />
      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Settings sections" className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <ul className="flex gap-2 lg:flex-col lg:gap-1">
            {sections.map(({ to, label, icon: Icon }) => (
              <li key={to} className="shrink-0">
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-2.5 whitespace-nowrap rounded-control border px-3.5 text-sm transition-colors',
                      isActive
                        ? 'border-brand bg-brand-soft font-medium text-ink'
                        : 'border-border bg-surface text-muted hover:text-ink lg:border-transparent lg:bg-transparent lg:hover:bg-surface',
                    )
                  }
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
