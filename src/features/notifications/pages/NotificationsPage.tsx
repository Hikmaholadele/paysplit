import { BellOff, CheckCheck } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ensureApiError } from '../../../api/errors'
import { PageHeader } from '../../../components/PageHeader'
import { Button } from '../../../components/ui/Button'
import { Pagination } from '../../../components/ui/Pagination'
import { Alert, EmptyState, ErrorState, Skeleton } from '../../../components/ui/States'
import { Tabs } from '../../../components/ui/Tabs'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { NOTIFICATIONS_PAGE_SIZE, notificationsApi } from '../api'
import { NotificationItem } from '../components/NotificationItem'
import type { AppNotification } from '../types'
import { refreshUnreadCount, setUnreadCount, useUnreadCount } from '../unreadStore'

type Filter = 'all' | 'unread'
const LIST_ID = 'notification-list'

/** Notification centre: all or unread, paged, with mark as read and mark all as read. */
export function NotificationsPage() {
  useDocumentTitle('Notifications')
  const [params, setParams] = useSearchParams()
  const filter: Filter = params.get('filter') === 'unread' ? 'unread' : 'all'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const unreadCount = useUnreadCount()

  const load = useCallback(async () => {
    const result = await notificationsApi.list({ page, limit: NOTIFICATIONS_PAGE_SIZE, unreadOnly: filter === 'unread' })
    if (result.unreadCount !== null) setUnreadCount(result.unreadCount)
    return result
  }, [page, filter])
  const list = useResource(load)
  const data = list.data

  const [busyId, setBusyId] = useState<string | null>(null)
  const [markingAll, setMarkingAll] = useState(false)
  const [error, setError] = useState<string>()

  function go(next: { filter?: Filter; page?: number }) {
    setError(undefined)
    const search = new URLSearchParams()
    const nextFilter = next.filter ?? filter
    const nextPage = next.page ?? 1
    if (nextFilter === 'unread') search.set('filter', 'unread')
    if (nextPage > 1) search.set('page', String(nextPage))
    setParams(search)
  }

  async function markRead(n: AppNotification) {
    if (!data) return
    setBusyId(n.id)
    setError(undefined)
    try {
      await notificationsApi.markRead(n.id)
      const items =
        filter === 'unread' ? data.items.filter((item) => item.id !== n.id) : data.items.map((item) => (item.id === n.id ? { ...item, read: true } : item))
      list.setData({ ...data, items })
      if (unreadCount !== null) setUnreadCount(unreadCount - 1)
      void refreshUnreadCount()
    } catch (caught) {
      setError(ensureApiError(caught).message)
    } finally {
      setBusyId(null)
    }
  }

  async function markAllRead() {
    if (!data) return
    setMarkingAll(true)
    setError(undefined)
    try {
      await notificationsApi.markAllRead()
      list.setData({ ...data, items: filter === 'unread' ? [] : data.items.map((item) => ({ ...item, read: true })), hasNext: filter === 'unread' ? false : data.hasNext })
      setUnreadCount(0)
    } catch (caught) {
      setError(ensureApiError(caught).message)
    } finally {
      setMarkingAll(false)
    }
  }

  /** Opening a linked item also marks it read; the list is left as is because the page changes. */
  function onOpen(n: AppNotification) {
    if (n.read) return
    notificationsApi.markRead(n.id).then(() => refreshUnreadCount(), () => undefined)
  }

  const hasUnread = (unreadCount ?? 0) > 0 || Boolean(data?.items.some((item) => !item.read))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Notifications"
        description={unreadCount ? `You have ${unreadCount} unread ${unreadCount === 1 ? 'notification' : 'notifications'}.` : undefined}
        actions={
          <Button
            variant="secondary"
            leftIcon={<CheckCheck className="size-4" aria-hidden="true" />}
            onClick={markAllRead}
            loading={markingAll}
            disabled={!data || !hasUnread}
          >
            Mark all as read
          </Button>
        }
      />

      <div className="flex flex-col gap-4">
        <Tabs
          label="Show notifications"
          controls={LIST_ID}
          value={filter}
          onChange={(value) => go({ filter: value })}
          items={[
            { value: 'all', label: 'All' },
            { value: 'unread', label: 'Unread' },
          ]}
          className="self-start"
        />

        {error && <Alert tone="error">{error}</Alert>}

        <section id={LIST_ID} aria-label={filter === 'unread' ? 'Unread notifications' : 'All notifications'} className="overflow-hidden rounded-card border border-border bg-surface">
          {list.loading && !data ? (
            <div role="status" aria-label="Loading notifications" className="flex flex-col gap-3 p-5 sm:p-6">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : list.error ? (
            <ErrorState description="We could not load your notifications." onRetry={list.reload} />
          ) : data && data.items.length > 0 ? (
            <ul className={list.loading ? 'divide-y divide-border opacity-60' : 'divide-y divide-border'} aria-busy={list.loading || undefined}>
              {data.items.map((n) => (
                <NotificationItem key={n.id} notification={n} busy={busyId === n.id} onMarkRead={markRead} onOpen={onOpen} />
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<BellOff className="size-6" />}
              title={filter === 'unread' ? 'You are all caught up' : 'No notifications yet'}
              description={filter === 'unread' ? 'You have no unread notifications.' : 'Updates about your salary, splits and transfers will appear here.'}
            />
          )}
        </section>

        {data && (
          <Pagination
            label="Notification pages"
            page={page}
            hasNext={data.hasNext}
            total={data.total}
            pageSize={NOTIFICATIONS_PAGE_SIZE}
            loading={list.loading}
            onChange={(next) => go({ page: next })}
          />
        )}
      </div>
    </div>
  )
}
