import { Bell, ChevronRight, Plus, Share } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ensureApiError } from '../../../api/errors'
import { Button } from '../../../components/ui/Button'
import { Spinner } from '../../../components/ui/Spinner'
import { useResource } from '../../../hooks/useResource'
import { cn } from '../../../utils/cn'
import { notificationsApi } from '../../notifications/api'
import type { AppNotification } from '../../notifications/types'
import { saveFile, transactionsApi } from '../../transactions/api'
import { exportError } from '../../transactions/messages'
import { EMPTY_FILTERS } from '../../transactions/types'
import { greetingDate, lagosHour } from '../dates'

const loadLatest = () => notificationsApi.list({ page: 1, limit: 3, unreadOnly: false })

function greeting(): string {
  const hour = lagosHour()
  return hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening'
}

interface Props {
  firstName: string | null
  onCreateWallet: () => void
}

/**
 * Dashboard banner from the Figma "Dashboard" frame: greeting and date,
 * the latest notifications (GET /notifications) as a small carousel, and
 * the Export and Create Wallet actions. Export downloads the full
 * transaction statement (GET /transactions/export).
 */
export function DashboardHero({ firstName, onCreateWallet }: Props) {
  const { weekday, date } = greetingDate()
  const notifications = useResource(loadLatest)
  const [exporting, setExporting] = useState(false)
  const [exportMessage, setExportMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  async function handleExport() {
    setExporting(true)
    setExportMessage(null)
    try {
      const file = await transactionsApi.exportCsv(EMPTY_FILTERS)
      saveFile(file)
      setExportMessage({ tone: 'success', text: `Your statement was downloaded as ${file.filename}.` })
    } catch (error) {
      setExportMessage({ tone: 'error', text: exportError(ensureApiError(error)) })
    } finally {
      setExporting(false)
    }
  }

  return (
    <section
      aria-labelledby="dashboard-title"
      className="relative mx-[calc(50%-50vw)] -mt-6 overflow-hidden bg-black text-white sm:-mt-8"
    >
      {/* Blue glow from the design's banner artwork. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_90%_at_55%_0%,rgba(19,74,120,0.75),transparent_70%)]" />
      <div className="relative mx-auto flex min-h-80 max-w-7xl flex-col gap-6 px-4 pt-8 pb-6 sm:px-6 lg:flex-row lg:items-end lg:gap-8 lg:px-8">
        <div className="lg:flex-1">
          <h1 id="dashboard-title" className="text-3xl font-normal tracking-tight sm:text-4xl">
            {greeting()}
            {firstName ? `, ${firstName}!` : '!'}
          </h1>
          <p className="mt-2 text-white/75">
            <span className="font-semibold text-white">{weekday},</span> {date}
          </p>
        </div>

        <NotificationCarousel items={notifications.data?.items} loading={notifications.loading && !notifications.data} failed={!!notifications.error && !notifications.data} />

        <div className="flex flex-col items-start gap-2 lg:flex-1 lg:items-end">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              aria-busy={exporting || undefined}
              className="inline-flex h-12 items-center gap-2 rounded-control border border-white/25 bg-black/40 px-5 text-sm font-medium text-white hover:bg-white/10 disabled:opacity-60"
            >
              {exporting ? <Spinner className="size-4" /> : null}
              Export
              <Share className="size-4" aria-hidden="true" />
            </button>
            <Button size="lg" leftIcon={<Plus className="size-4" aria-hidden="true" />} onClick={onCreateWallet} className="text-sm">
              Create Wallet
            </Button>
          </div>
          <p role="status" className={cn('max-w-xs text-sm lg:text-right', exportMessage?.tone === 'error' ? 'text-[#ffb4a8]' : 'text-white/80')}>
            {exportMessage?.text}
          </p>
        </div>
      </div>
    </section>
  )
}

function NotificationCarousel({ items, loading, failed }: { items: AppNotification[] | undefined; loading: boolean; failed: boolean }) {
  const [index, setIndex] = useState(0)
  const list = items ?? []
  const current = list[Math.min(index, Math.max(list.length - 1, 0))]
  const text = current ? (current.body ?? current.title ?? 'You have a new notification.') : null

  return (
    <div className="relative w-full self-stretch lg:max-w-80 lg:self-end">
      {/* The stacked cards behind, as in the design. */}
      {list.length > 1 && <span aria-hidden="true" className="absolute inset-y-6 -right-3 w-full rounded-t-2xl border border-white/10 bg-white/5" />}
      <section
        aria-label="Latest notification"
        aria-roledescription="carousel"
        className="relative flex h-full min-h-44 flex-col rounded-t-2xl border border-white/10 bg-gradient-to-b from-blue-850 to-black px-5 pt-4 pb-3"
      >
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <Bell className="size-4" aria-hidden="true" />
            Notification
          </span>
          <Link to={current?.link ?? '/notifications'} className="flex items-center gap-1 text-brand hover:underline">
            View
            <span className="sr-only"> {current?.link ? 'this notification' : 'all notifications'}</span>
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <p className="mt-5 line-clamp-3 text-lg leading-snug" aria-live="polite">
          {loading ? 'Loading…' : failed ? 'Notifications could not be loaded.' : (text ?? 'You are all caught up. New notifications will appear here.')}
        </p>
        {list.length > 1 && (
          <div className="mt-auto flex justify-center gap-1.5 pt-3">
            {list.map((item, i) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Show notification ${i + 1} of ${list.length}`}
                aria-current={i === index ? 'true' : undefined}
                onClick={() => setIndex(i)}
                className="grid h-6 place-items-center"
              >
                <span aria-hidden="true" className={cn('block h-1 rounded-full', i === index ? 'w-7 bg-brand' : 'w-2 bg-white/30')} />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
