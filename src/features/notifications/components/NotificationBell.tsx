import { Bell } from 'lucide-react'
import { useEffect } from 'react'
import { NavLink } from 'react-router'
import { cn } from '../../../utils/cn'
import { refreshUnreadCount, useUnreadCount } from '../unreadStore'

/** Header bell: opens the notification centre and shows the unread count. */
export function NotificationBell({ className }: { className: string }) {
  const unread = useUnreadCount()

  useEffect(() => {
    void refreshUnreadCount()
    // Pick up new notifications when the user comes back to the tab.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshUnreadCount()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  const label = unread ? `Notifications, ${unread} unread` : 'Notifications'
  return (
    <NavLink to="/notifications" aria-label={label} className={({ isActive }) => cn(className, 'relative', isActive && 'border-brand text-ink')}>
      <Bell className="size-5" aria-hidden="true" />
      {unread ? (
        <span
          aria-hidden="true"
          className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-coral px-1 text-[0.6875rem] font-semibold leading-none text-white"
        >
          {unread > 99 ? '99+' : unread}
        </span>
      ) : null}
    </NavLink>
  )
}
