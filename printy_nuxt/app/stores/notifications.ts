import { defineStore } from 'pinia'
import type { NotificationItem, Paginated } from '~/types'

interface NotificationsState {
  items: NotificationItem[]
  unreadCount: number
  loading: boolean
  error: string | null
}

type Raw = Record<string, unknown>

/**
 * Notifications store.
 *
 * Reads `GET /me/notifications/` (page-paginated). Marking read uses the
 * server's PATCH actions; the unread badge uses the dedicated
 * `unread-count` endpoint.
 */
export const useNotificationStore = defineStore('notifications', {
  state: (): NotificationsState => ({
    items: [],
    unreadCount: 0,
    loading: false,
    error: null,
  }),

  getters: {
    unread: (s) => s.items.filter((n) => !n.read),
  },

  actions: {
    mapItem(row: Raw): NotificationItem {
      return {
        id: Number(row.id ?? 0),
        kind: String(row.type ?? row.notification_type ?? 'system'),
        title: String(row.title ?? 'Notification'),
        body: (row.body as string | null) ?? (row.message as string | null) ?? null,
        read: Boolean(row.is_read),
        created_at: String(row.created_at ?? ''),
        href: (row.action_url as string | null) ?? (row.target_url as string | null) ?? null,
        priority: String(row.priority ?? 'normal'),
      }
    },

    async fetchAll(filter: 'all' | 'unread' | 'action_needed' = 'all') {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const data = await api.get<Paginated<Raw> | Raw[]>('/me/notifications/', {
          query: { filter },
        })
        this.items = (Array.isArray(data) ? data : data.results).map((row) => this.mapItem(row))
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load notifications.'
      } finally {
        this.loading = false
      }
    },

    async fetchUnreadCount() {
      try {
        const api = useApi()
        const data = await api.get<{ count: number }>('/me/notifications/unread-count/')
        this.unreadCount = Number(data.count ?? 0)
      } catch {
        // The badge is best-effort; never block the page on it.
      }
    },

    async markRead(id: number) {
      const item = this.items.find((n) => n.id === id)
      // Already read: no server call, no badge change.
      if (item?.read) return
      const api = useApi()
      await api.patch(`/me/notifications/${id}/mark-read/`)
      if (item) item.read = true
      this.unreadCount = Math.max(0, this.unreadCount - 1)
    },

    async markAllRead() {
      const api = useApi()
      await api.patch('/me/notifications/mark-all-read/')
      this.items.forEach((n) => {
        n.read = true
      })
      this.unreadCount = 0
    },
  },
})
