import { apiClient } from '../../api/client'
import { parseNotificationPage, type NotificationPage } from './normalise'
import type { NotificationQuery } from './types'

export const NOTIFICATIONS_PAGE_SIZE = 20

export const notificationsApi = {
  /** GET /notifications: newest first, with unreadCount. */
  async list({ page, limit, unreadOnly }: NotificationQuery): Promise<NotificationPage> {
    const params: Record<string, string | number> = { page, limit }
    if (unreadOnly) params.unreadOnly = 'true'
    const { data } = await apiClient.get<unknown>('/notifications', { params })
    return parseNotificationPage(data, page, limit)
  },

  /** POST /notifications/{id}/read. */
  async markRead(id: string): Promise<void> {
    await apiClient.post(`/notifications/${encodeURIComponent(id)}/read`)
  },

  /** POST /notifications/read-all. */
  async markAllRead(): Promise<void> {
    await apiClient.post('/notifications/read-all')
  },
}
