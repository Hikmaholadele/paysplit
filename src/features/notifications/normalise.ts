import { asNumber, at, isObject, pickArray, pickString, unwrapData } from '../../utils/json'
import { toPage, type Page } from '../../utils/pagination'
import { readNotificationLink } from './links'
import type { AppNotification } from './types'

function readRead(item: Record<string, unknown>): boolean {
  for (const key of ['read', 'isRead']) {
    if (typeof item[key] === 'boolean') return item[key] as boolean
  }
  if ('readAt' in item) return item.readAt !== null && item.readAt !== undefined
  if (typeof item.status === 'string') return item.status.toLowerCase() === 'read'
  // Not stated: treat as read so nothing is shown as needing attention by guesswork.
  return true
}

export function parseNotification(item: unknown): AppNotification | null {
  if (!isObject(item)) return null
  const id = pickString(item, ['id', '_id'])
  if (!id) return null
  return {
    id,
    title: pickString(item, ['title', 'subject', 'heading']),
    body: pickString(item, ['body', 'message', 'content', 'text', 'description']),
    type: pickString(item, ['type', 'category', 'kind']),
    read: readRead(item),
    createdAt: pickString(item, ['createdAt', 'sentAt', 'timestamp']),
    link: readNotificationLink(item),
  }
}

export interface NotificationPage extends Page<AppNotification> {
  /** "Includes unreadCount for the bell badge". Null if it is missing. */
  unreadCount: number | null
}

export function parseNotificationPage(body: unknown, page: number, limit: number): NotificationPage {
  const data = unwrapData(body)
  const list = pickArray(data, ['items', 'notifications', 'results', 'rows', 'data', '']) ?? []
  const items = list.flatMap((item) => {
    const notification = parseNotification(item)
    return notification ? [notification] : []
  })
  const unreadCount = [at(body, 'unreadCount'), at(data, 'unreadCount'), at(data, 'meta.unreadCount'), at(body, 'meta.unreadCount')]
    .map(asNumber)
    .find((value) => value !== null) ?? null
  return { ...toPage(data, items, page, limit), unreadCount }
}
