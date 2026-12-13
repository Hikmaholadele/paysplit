/**
 * GET /notifications has no documented item schema. Only fields the app
 * can read with confidence are named; anything missing is null.
 */
export interface AppNotification {
  id: string
  title: string | null
  body: string | null
  type: string | null
  read: boolean
  createdAt: string | null
  /** A supported in-app route, or null when the item links nowhere we know. */
  link: string | null
}

export interface NotificationQuery {
  page: number
  limit: number
  unreadOnly: boolean
}
