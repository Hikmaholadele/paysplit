import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { cn } from '../../../utils/cn'
import { formatDateTime } from '../../dashboard/dates'
import { humanise } from '../../dashboard/format'
import type { AppNotification } from '../types'

interface Props {
  notification: AppNotification
  busy: boolean
  onMarkRead: (notification: AppNotification) => void
  onOpen: (notification: AppNotification) => void
}

/** One notification. Unread items have a tinted background, a dot and a bold title. */
export function NotificationItem({ notification: n, busy, onMarkRead, onOpen }: Props) {
  const title = n.title ?? (n.type ? humanise(n.type) : 'Notification')
  return (
    <li className={cn('flex gap-3 px-5 py-4 sm:px-6', !n.read && 'bg-brand-soft/60')}>
      <span className="mt-2 size-2.5 shrink-0" aria-hidden="true">
        {!n.read && <span className="block size-2.5 rounded-full bg-primary" />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className={cn('text-sm text-ink', n.read ? 'font-normal' : 'font-semibold')}>
          {!n.read && <span className="sr-only">Unread: </span>}
          {n.link ? (
            <Link to={n.link} onClick={() => onOpen(n)} className="hover:text-primary hover:underline">
              {title}
              <ChevronRight className="ml-0.5 inline size-4 align-text-bottom" aria-hidden="true" />
            </Link>
          ) : (
            title
          )}
        </p>
        {n.body && <p className="text-sm text-muted">{n.body}</p>}
        {n.createdAt && (
          <p className="text-xs text-subtle-ink">
            <time dateTime={n.createdAt}>{formatDateTime(n.createdAt)}</time>
          </p>
        )}
      </div>
      {!n.read && (
        <Button variant="ghost" size="sm" className="shrink-0 self-start" loading={busy} onClick={() => onMarkRead(n)} aria-label={`Mark as read: ${title}`}>
          Mark as read
        </Button>
      )}
    </li>
  )
}
