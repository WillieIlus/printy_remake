import { defineStore } from 'pinia'
import type { Paginated } from '~/types'
import { useAuthStore } from '~/stores/auth'

export interface InboxRow {
  id: number
  /** Conversation anchor: the ticket the message belongs to. */
  key: string
  title: string
  snippet: string
  unread: boolean
  /** Server read timestamp, when the backend supplies one. */
  read_at?: string | null
  direction: 'inbound' | 'outbound'
  received_at: string
  kind: string
  /** Deep link into the Job Ticket conversation. */
  ticketHref: string | null
}

interface MessagesState {
  inbox: InboxRow[]
  unread: number
  /** Which backend surface the current inbox came from. */
  inboxSource: 'buyer' | 'printer' | 'threads'
  loading: boolean
  error: string | null
  marking: boolean
}

type Raw = Record<string, unknown>

/**
 * Messages store.
 *
 * The backend exposes per-audience inboxes (`/client/messages/` for buyers,
 * `/shop/messages/` for printers) as flat inbound message lists — there is no
 * free-form conversation picker. Every conversation is anchored to a Job
 * Ticket; replies happen inside the ticket conversation, so rows deep-link
 * into `/buyer/jobs/<reference>` (or the printer equivalent) rather than
 * attempting a chat thread here.
 */
export const useMessagesStore = defineStore('messages', {
  state: (): MessagesState => ({
    inbox: [],
    unread: 0,
    inboxSource: 'buyer',
    loading: false,
    error: null,
    marking: false,
  }),

  getters: {
    unreadRows: (s) => s.inbox.filter((row) => row.unread),
  },

  actions: {
    async fetchInbox(role: 'buyer' | 'printer') {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const data = await api.get<Paginated<Raw> | Raw[]>(
          role === 'printer' ? '/shop/messages/' : '/client/messages/',
        )
        this.inboxSource = role
        const rows = Array.isArray(data) ? data : data.results
        this.inbox = rows.map((row) => this.mapInboxRow(row, role))
        this.unread = this.inbox.filter((row) => row.unread).length
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load messages.'
      } finally {
        this.loading = false
      }
    },

    /**
     * Manager + admin surface: the ticket thread lives inside each Job
     * Ticket, so this lists the ticket desk rows to deep-link from.
     */
    async fetchTicketThreads() {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const auth = useAuthStore()
        // Deep-link into the viewer's own ticket detail, not the API path.
        const base =
          auth.activeRole === 'admin'
            ? '/admin/tickets/'
            : auth.activeRole === 'printer'
              ? '/printer/jobs/'
              : auth.activeRole === 'buyer'
                ? '/buyer/jobs/'
                : '/manager/jobs/'
        const data = await api.get<Paginated<Raw> | Raw[]>('/managed-jobs/')
        this.inboxSource = 'threads'
        const rows = Array.isArray(data) ? data : data.results
        this.inbox = rows.map((row) => {
          const reference = String(row.quote_request_reference ?? row.managed_reference ?? row.code ?? '')
          const title = String(row.title ?? 'Job Ticket')
          const unread = Boolean(row.ops_review_required) || Boolean(row.dispute_open)
          return {
            id: Number(row.id ?? 0),
            key: reference,
            title,
            snippet: String(row.status ?? '').replace(/_/g, ' '),
            unread,
            direction: 'inbound' as const,
            received_at: String(row.updated_at ?? row.created_at ?? ''),
            kind: 'ticket',
            // The server's own deep link wins; fall back to the viewer's
            // ticket detail route.
            ticketHref:
              String(row.action_url ?? row.target_url ?? '') ||
              (reference ? `${base}${reference}` : null),
          }
        })
        this.unread = this.inbox.filter((row) => row.unread).length
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load ticket threads.'
      } finally {
        this.loading = false
      }
    },

    /** Live-refresh the role inbox without a skeleton flash. */
    async refreshInboxSilent(role: 'buyer' | 'printer') {
      try {
        const api = useApi()
        const data = await api.get<Paginated<Raw> | Raw[]>(
          role === 'printer' ? '/shop/messages/' : '/client/messages/',
          { silent: true },
        )
        this.inboxSource = role
        const rows = Array.isArray(data) ? data : data.results
        this.inbox = rows.map((row) => this.mapInboxRow(row, role))
        this.unread = this.inbox.filter((row) => row.unread).length
      } catch {
        // Keep the last good inbox during transient failures.
      }
    },

    mapInboxRow(row: Raw, role: 'buyer' | 'printer'): InboxRow {
      const quoteRequestId = Number(row.quote_request_id ?? 0)
      const counterparty =
        role === 'buyer'
          ? String(row.shop_name ?? 'Printy')
          : String(row.client_name ?? 'Client')
      const actionUrl = String(row.action_url ?? row.target_url ?? '')
      const generic = /^\/app\/(?:buyer|printer)\/?(?:\?.*)?$/.test(actionUrl)
      const ticketHref = !generic && actionUrl
        ? actionUrl
        : quoteRequestId
          ? `${role === 'printer' ? '/printer/jobs' : '/buyer/jobs'}/JT-${quoteRequestId}`
          : actionUrl || null
      return {
        id: Number(row.id ?? 0),
        key: quoteRequestId ? `qr-${quoteRequestId}` : String(row.id ?? ''),
        title: counterparty,
        snippet: String(row.snippet ?? row.body ?? ''),
        unread: row.read_at == null,
        read_at: (row.read_at as string | null) ?? null,
        direction: (String(row.direction) === 'outbound' ? 'outbound' : 'inbound'),
        received_at: String(row.sent_at ?? row.created_at ?? ''),
        kind: String(row.message_type ?? 'message'),
        ticketHref,
      }
    },

    async markRead(row: InboxRow) {
      if (!row.unread || row.kind === 'ticket') return
      this.marking = true
      try {
        const api = useApi()
        const path =
          this.inboxSource === 'printer'
            ? `/shop/messages/${row.id}/read/`
            : `/client/messages/${row.id}/read/`
        await api.post(path)
        row.unread = false
        this.unread = Math.max(0, this.unread - 1)
      } finally {
        this.marking = false
      }
    },

    async markAllRead(role: 'buyer' | 'printer') {
      this.marking = true
      try {
        const api = useApi()
        await api.post(
          role === 'printer' ? '/shop/messages/mark-all-read/' : '/client/messages/mark-all-read/',
        )
        this.inbox.forEach((row) => {
          row.unread = false
        })
        this.unread = 0
      } finally {
        this.marking = false
      }
    },
  },
})
