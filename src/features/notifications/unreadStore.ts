import { useSyncExternalStore } from 'react'
import { notificationsApi } from './api'

/**
 * Unread count for the bell badge, shared by the shell and the
 * notification centre. There is no count endpoint: GET /notifications
 * includes unreadCount, so the smallest page (limit 1) is requested.
 * Kept in memory only. null means unknown (not loaded or failed).
 */
let count: number | null = null
let pending: Promise<void> | null = null
const listeners = new Set<() => void>()

export function setUnreadCount(value: number | null): void {
  const next = value === null ? null : Math.max(0, Math.round(value))
  if (next === count) return
  count = next
  listeners.forEach((listener) => listener())
}

/** Re-reads the count from the API. Failures keep the last known value. */
export function refreshUnreadCount(): Promise<void> {
  pending ??= notificationsApi
    .list({ page: 1, limit: 1, unreadOnly: false })
    .then((page) => setUnreadCount(page.unreadCount))
    .catch(() => undefined)
    .finally(() => {
      pending = null
    })
  return pending
}

/** Clears the count when the session ends. */
export function resetUnreadCount(): void {
  setUnreadCount(null)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useUnreadCount(): number | null {
  return useSyncExternalStore(subscribe, () => count)
}
