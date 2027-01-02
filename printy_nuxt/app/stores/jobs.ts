import { defineStore } from 'pinia'
import { useAuthStore } from '~/stores/auth'
import type {
  ArtworkWorkflow,
  CanonicalStage,
  JobEvent,
  JobStatus,
  JobTicket,
  Message,
  NextAction,
  Paginated,
  ProductionActivityState,
  PublicUser,
  Quote,
  Role,
  StageProgress,
} from '~/types'

interface JobsState {
  items: JobTicket[]
  current: JobTicket | null
  /** Numeric ManagedJob id behind the current ticket — drives all write paths. */
  jobId: number | null
  quoteRequestId: number | null
  ticketReference: string | null
  nextAction: NextAction | null
  events: JobEvent[]
  messages: Message[]
  loading: boolean
  loadingCurrent: boolean
  error: string | null
  actionError: string | null
  actionInProgress: boolean
}

type Raw = Record<string, unknown>

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function str(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  // Never render "[object Object]" in a title, name or reference.
  return fallback
}

/** Compose a readable ticket title from `_buyer_spec_summary()` rows. */
export function titleFromSpec(summary: unknown, fallback = 'Print request'): string {
  if (typeof summary === 'string' && summary.trim()) return summary.trim()
  const rows = Array.isArray(summary)
    ? summary
    : summary && typeof summary === 'object'
      ? [summary]
      : []
  const first = rows[0] as Raw | undefined
  if (!first) return fallback
  const product = str(first.product_name) || str(first.title) || 'Print job'
  const quantity = Number(first.quantity ?? 0)
  return quantity > 0 ? `${quantity} × ${product}` : product
}

function mapActivityState(state: string): ProductionActivityState['state'] {
  if (['done', 'complete', 'completed'].includes(state)) return 'done'
  if (['current', 'active', 'in_progress'].includes(state)) return 'in_progress'
  if (['queued', 'pending', 'upcoming', 'not_started'].includes(state)) return 'queued'
  return 'pending'
}

function mapStageState(state: string): StageProgress['state'] {
  if (state === 'done') return 'complete'
  if (state === 'current') return 'in_progress'
  if (state === 'blocked') return 'blocked'
  return 'not_started'
}

function normalisePerson(value: unknown, fallbackRole: Role): PublicUser | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Raw
  const name = str(raw.name ?? raw.full_name ?? raw.public_display_name)
  const first = str(raw.first_name) || name.split(' ')[0] || ''
  const last = str(raw.last_name) || (name.includes(' ') ? name.slice(name.indexOf(' ') + 1) : '')
  const shopName = str(raw.shop_name ?? raw.business_name) || (fallbackRole === 'printer' ? name : '')
  return {
    id: Number(raw.id ?? 0),
    first_name: first || name || fallbackRole,
    last_name: last,
    role: (str(raw.role) as Role) || fallbackRole,
    shop_name: shopName || null,
  }
}

/** Map the server's quote-card item into the frontend Quote shape. */
function normaliseQuoteItem(item: Raw | null): Quote | null {
  if (!item) return null
  const spec = (item.spec ?? {}) as Raw
  const price = (item.price ?? null) as Raw | null
  const clientTotal = price ? Number(price.amount ?? 0) : 0
  return {
    id: Number(item.legacy_id ?? 0),
    reference: str(item.code),
    legacy_type: str(item.legacy_type, 'request'),
    status: (str(item.status, 'draft') as Quote['status']) ?? 'draft',
    item: {
      id: Number(item.legacy_id ?? 0),
      product: str(spec.product, 'Print job'),
      product_category: '',
      quantity: Number(spec.quantity ?? 0),
      size: null,
      paper: null,
      gsm: null,
      colour: null,
      sides: null,
      finishing: [],
      unit_price: clientTotal,
      total: clientTotal,
    },
    // Buyer-facing money: the single client total. No shop prices, markup or
    // Printy fee exist in this payload — the API never serialises them here.
    financials: {
      currency: str(price?.currency, 'KES'),
      subtotal: clientTotal,
      printy_fee: 0,
      delivery_fee: 0,
      client_total: clientTotal,
    },
    speed_tier: '',
    due_date: null,
    markup_percent: null,
    sent_at: null,
    accepted_at: null,
    expires_at: null,
    manager: null,
    printer: null,
    share_token: null,
  }
}

export function normaliseThreadItem(item: Raw): Message {
  const actor = (item.actor ?? {}) as Raw
  const name = str(actor.name, 'Printy')
  const body = str(item.body) || str(item.title)
  const metadata = (item.metadata ?? {}) as Raw
  const fileUrl = metadata.file_url ?? metadata.download_url ?? null
  // Federated thread items carry string ids like "message-123" (pre-job
  // QuoteRequestMessage rows) or numeric message_id. Preserve the real numeric
  // id so Vue keys and read operations never see NaN.
  const rawId = String(item.message_id ?? item.id ?? '')
  const trailing = rawId.match(/-(\d+)$/)?.[1]
  const messageId: number | string = /^\d+$/.test(rawId)
    ? Number(rawId)
    : trailing
      ? Number(trailing)
      : rawId || 0
  // Preserve the server's own fields: real sent/read timestamps and the
  // conversation anchor — never synthesise a null read_at.
  return {
    id: messageId,
    conversation:
      item.conversation != null && item.conversation !== '' ? String(item.conversation) : 'ticket',
    sender: {
      id: Number(actor.id ?? 0),
      first_name: name,
      last_name: '',
      role: (str(actor.role) as Role) || 'system',
    },
    sender_role: (str(actor.role) as Role) || 'system',
    body,
    attachments: fileUrl
      ? [
          {
            id: Number(messageId) || 0,
            name: str(metadata.file_name ?? metadata.title, 'Attachment'),
            url: String(fileUrl),
            content_type: str(metadata.content_type ?? ''),
            size_bytes: metadata.size ? Number(metadata.size) : 0,
          },
        ]
      : [],
    sent_at: str(item.sent_at ?? item.at),
    read_at: str(item.read_at) || null,
    kind: str(item.type, 'message'),
  }
}

function normaliseTimelineEvent(item: Raw): JobEvent {
  const payload = (item.payload ?? {}) as Raw
  const label = str(payload.label ?? payload.title ?? payload.summary) || str(item.event_type)
  const detail =
    str(payload.detail ?? payload.note ?? payload.reason ?? payload.description) || null
  return {
    id: Number(item.id ?? 0),
    occurred_at: str(item.created_at),
    actor: item.actor_name
      ? { id: Number(item.actor_user_id ?? 0), first_name: str(item.actor_name), last_name: '', role: 'system' }
      : null,
    actor_role: (str(item.actor_role) as Role) || null,
    event: str(item.event_type),
    label,
    detail,
    stage: 'quote',
  }
}

/** Exported for unit tests — normalises the three payload shapes defensively. */
export function normaliseTicket(raw: Raw): JobTicket {
  // Shape 1 — the ticket view wrapper: {ticket, reference, card, quote, thread,
  // timeline, job_id, ...}. Shape 2 — a ManagedJobSerializer list row with an
  // embedded `ticket` block. Shape 3 — a legacy flat card.
  const ticketBlock = (raw.ticket ?? null) as Raw | null
  const flat = ((raw.card ?? raw) as Raw) ?? {}
  const stageSource = ticketBlock ?? flat

  const reference =
    str(raw.reference) ||
    str(raw.ticket_reference) ||
    str(flat.quote_request_reference) ||
    str(flat.reference) ||
    str(flat.managed_reference) ||
    str(flat.job_reference) ||
    str(flat.job_code) ||
    str(flat.code)

  const stagesRaw = (stageSource.stages ?? []) as Raw[]
  const overallPercent = Number((stageSource.progress as Raw | undefined)?.percent ?? 0)
  const stages: StageProgress[] = stagesRaw.map((s) => {
    const state = mapStageState(str(s.state))
    const seconds = Number(s.duration_seconds ?? 0)
    return {
      key: (str(s.key) as CanonicalStage) ?? 'quote',
      label: str(s.label) || str(s.key),
      state,
      percent: state === 'complete' ? 100 : state === 'in_progress' ? overallPercent : 0,
      summary: str(s.summary) || null,
      time_taken: seconds > 0
        ? `${Math.max(1, Math.round(seconds / 60))} min`
        : str(s.time_taken) || null,
      estimated_remaining: str(s.estimated_remaining)
        || (Number(s.estimated_remaining_seconds ?? 0) > 0
          ? `${Math.max(1, Math.round(Number(s.estimated_remaining_seconds) / 60))} min`
          : null),
      started_at: str(s.entered_at) || str(s.started_at) || null,
      expected_completion: str(s.expected_completion) || null,
      current_activity: str(s.current_activity) || null,
      next_activity: str(s.next_activity) || null,
      activities: Array.isArray(s.activities)
        ? (s.activities as Raw[]).map((a) => ({
            key: str(a.key) as ProductionActivityState['key'],
            label: str(a.label) || str(a.key),
            state: mapActivityState(str(a.state)),
            started_at: str(a.started_at) || null,
            completed_at: str(a.completed_at) || null,
            note: str(a.note) || null,
          }))
        : [],
    }
  })

  const actionRaw = (stageSource.next_action ?? null) as Raw | null
  const owner = (stageSource.owner ?? null) as Raw | null
  const nextAction: NextAction | null = actionRaw
    ? {
        key: str(actionRaw.code ?? actionRaw.key ?? 'none'),
        label: str(actionRaw.label ?? 'No action needed'),
        actor: (str(actionRaw.actor ?? owner?.role) as NextAction['actor']) ?? 'buyer',
        method: 'POST',
        href: str(actionRaw.target) || null,
        disabled: ['none', ''].includes(str(actionRaw.code ?? actionRaw.key ?? 'none')),
        reason: null,
      }
    : null

  const workflowPayload = (flat.artwork_workflow ?? null) as Raw | null
  const artwork: ArtworkWorkflow | null = workflowPayload
    ? {
        buyer_declaration: str(workflowPayload.source) === 'manager_holds' ? 'manager_has_it' : 'upload_now',
        manager_possession: str(workflowPayload.claim_state) === 'accepted' ? 'confirmed' : 'unknown',
        versions: [],
        active_version: null,
        handover: {
          uploaded_by: workflowPayload.file_present
            ? {
                id: 0,
                first_name: str(workflowPayload.source) === 'manager_holds' ? 'Manager' : 'Buyer',
                last_name: '',
                role: 'buyer',
              }
            : null,
          manager_confirmed_at: str(workflowPayload.accepted_at) || null,
          reviewed_by: workflowPayload.reviewed_by ? { id: Number(workflowPayload.reviewed_by), first_name: 'Manager', last_name: '', role: 'manager' } : null,
          approved_by: null,
          approved_version: workflowPayload.review_file_id ? Number(workflowPayload.review_file_id) : null,
          sent_to_printer_at: str(workflowPayload.printer_acknowledged_at) || null,
          printer_confirmed_at: str(workflowPayload.printer_acknowledged_at) || null,
        },
      }
    : null

  const quoteSpec = ((raw.quote as Raw | null)?.spec ?? {}) as Raw

  return {
    id: Number(raw.job_id ?? flat.job_id ?? flat.id ?? 0),
    reference,
    title: str(flat.title, 'Job Ticket'),
    description: null,
    // Tracked rows carry the workflow state in `state`, list rows in `status`.
    status:
      ((str(flat.status) || str(flat.state || 'draft')) as JobStatus) ?? 'draft',
    quantity: Number(quoteSpec.quantity ?? flat.quantity ?? 0),
    specifications: {
      product: str(quoteSpec.product) || null,
      summary: str(quoteSpec.summary) || null,
    },
    buyer: normalisePerson(flat.client ?? flat.buyer, 'buyer'),
    manager: normalisePerson(flat.manager ?? flat.broker, 'manager'),
    printer: normalisePerson(flat.printer ?? flat.assigned_shop, 'printer'),
    quote: normaliseQuoteItem((raw.quote ?? null) as Raw | null),
    payment: null,
    artwork,
    production: null,
    delivery: {
      method: str(flat.delivery_method ?? flat.method) || null,
      receiver: str(flat.receiver ?? flat.received_by) || null,
      tracking_ref: str(flat.tracking_ref ?? flat.tracking_reference) || null,
      notes: null,
      // Each delivery timestamp maps from its own source field — never shifted.
      dispatched_at: str(flat.dispatched_at ?? flat.dispatched) || null,
      delivered_at: str(flat.delivered_at ?? flat.delivered) || null,
      completed_at: str(flat.completed_at) || null,
      handover_code: null,
    },
    stages,
    current_stage: (str(stageSource.current_stage_key ?? flat.current_stage ?? 'quote') as CanonicalStage) ?? 'quote',
    stage_percent: overallPercent,
    responsible_party: str(owner?.label) || null,
    next_action: nextAction,
    due_date: str(stageSource.due_at) || str(flat.requested_deadline) || null,
    created_at:
      str(flat.created_at) ||
      str((raw.quote as Raw | undefined)?.created_at) ||
      str((raw.assignment as Raw | undefined)?.created_at) ||
      str((raw.timing as Raw | undefined)?.created_at),
    updated_at: str(flat.updated_at),
    links: null,
  }
}

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

/**
 * Job Ticket store.
 *
 * Reads the canonical role-projected ticket endpoint
 * `GET /tickets/<JT-reference>/` (with a server-side numeric-ID fallback for
 * deep links), whose payload carries the server-computed ticket projection,
 * quote card, thread and timeline. Every stage and next-action comes from the
 * server; the single write path is `POST /managed-jobs/<id>/actions/next/`
 * with the server's own action code.
 */
/**
 * Last-resort client-side resolution for a numeric deep-link ID when the API
 * does not offer its `/tickets/<numeric>/` fallback. Assignment-aware: backend
 * links also carry job-assignment IDs, not just managed-job/quote-request IDs.
 */
/** Reference of the managed-job row whose own `id` is `id` (no cross-model ids). */
export function managedRowReference(rows: Raw[], id: string): string | null {
  const target = Number(id)
  if (!/^\d+$/.test(id) || !Number.isFinite(target) || target <= 0) return null
  const row = rows.find((r) => Number(r.id) === target)
  if (!row) return null
  const ref = str(row.ticket_reference) || str(row.reference) || str(row.code)
  return ref || null
}

/**
 * Buyer/manager list rows from the role serializers omit the reference and
 * title. The card envelope (`/managed-jobs/<pk>/card/`, keyed by ManagedJob pk,
 * so no cross-model id clash) carries `code` (a JT/QR/MJ reference the ticket
 * endpoint accepts) and `title`. Fill those in, silently, per row.
 */
export async function enrichRowsMissingReference(rows: Raw[]): Promise<Raw[]> {
  const missing = rows.filter(
    (r) => Number(r.id) > 0 && !managedRowReference([r], String(r.id)),
  )
  if (!missing.length) return rows
  const api = useApi()
  await Promise.all(
    missing.map(async (row) => {
      try {
        const card = await api.get<Raw>(`/managed-jobs/${Number(row.id)}/card/`, { silent: true })
        const item = ((card.jobs as Raw[] | undefined)?.[0] ?? card) as Raw
        const code = str(item.code)
        if (code && !str(row.ticket_reference)) row.ticket_reference = code
        if (!str(row.title) && str(item.title)) row.title = str(item.title)
      } catch {
        // Leave the row as-is: the card stays visible without a link.
      }
    }),
  )
  return rows
}

export function referenceFromId(rows: Raw[], id: string): string | null {
  const target = Number(id)
  if (!/^\d+$/.test(id) || !Number.isFinite(target) || target <= 0) return null
  for (const row of rows) {
    const ticket = (row.ticket ?? null) as Raw | null
    const card = (row.card ?? null) as Raw | null
    const quote = (row.quote ?? null) as Raw | null
    const assignment = (row.assignment ?? row.active_assignment ?? null) as Raw | null
    const assignments = Array.isArray(row.job_assignments)
      ? (row.job_assignments as Raw[])
      : Array.isArray(row.assignments)
        ? (row.assignments as Raw[])
        : []
    const nextParams = (
      ((row.next_action ?? ticket?.next_action ?? null) as Raw | null)?.params ?? null
    ) as Raw | null
    const ids = [
      row.id,
      row.job_id,
      row.managed_job_id,
      row.quote_request_id,
      row.assignment_id,
      nextParams?.assignment_id,
      nextParams?.job_id,
      ticket?.id,
      card?.id,
      quote?.id,
      quote?.legacy_id,
      assignment?.id,
      ...assignments.map((a) => a?.id),
    ]
    if (!ids.some((candidate) => Number(candidate) === target)) continue
    const ref =
      str(row.reference) ||
      str(row.ticket_reference) ||
      str(quote?.reference) ||
      str(ticket?.reference) ||
      str(row.quote_request_reference) ||
      str(card?.quote_request_reference) ||
      str(row.managed_reference) ||
      str(row.job_reference) ||
      str(row.code)
    if (ref) return ref
  }
  return null
}

/** Last `/managed-jobs/` rows, cached so numeric deep links resolve instantly. */
let lastManagedRows: Raw[] = []

export const useJobsStore = defineStore('jobs', {
  state: (): JobsState => ({
    items: [],
    current: null,
    jobId: null,
    quoteRequestId: null,
    ticketReference: null,
    nextAction: null,
    events: [],
    messages: [],
    loading: false,
    loadingCurrent: false,
    error: null,
    actionError: null,
    actionInProgress: false,
  }),

  getters: {
    byId: (s) => (id: number) => s.items.find((j) => j.id === id) ?? null,
    currentQuote: (s) => s.current?.quote ?? null,
    openTickets: (s) => s.items.filter((j) => j.status !== 'completed'),
  },

  actions: {
    async fetchList() {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const data = await api.get<Paginated<JobTicket> | Raw[]>('/managed-jobs/')
        lastManagedRows = await enrichRowsMissingReference(
          (Array.isArray(data) ? data : data.results) as Raw[],
        )
        const rows = lastManagedRows.map((j) => normaliseTicket(j))
        this.items = await this.mergeBuyerQuoteRequests(
          await this.mergeManagerQuotePipeline(rows),
        )
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load Job Tickets.'
      } finally {
        this.loading = false
      }
    },

    /**
     * Managers see the QUOTE stage too: intake creates a QuoteRequest (not a
     * ManagedJob), so a freshly submitted buyer ticket exists only in
     * `/dashboard/partner/quotes/` until pricing is sent and accepted. Merge
     * those rows in (deduped by reference; the ManagedJob row wins).
     */
    async mergeManagerQuotePipeline(rows: JobTicket[]): Promise<JobTicket[]> {
      const auth = useAuthStore()
      if (auth.activeRole !== 'manager') return rows
      try {
        const api = useApi()
        const data = await api.get<{ results?: Raw[] } | Raw[]>('/dashboard/partner/quotes/', {
          silent: true,
        })
        const quotes = ((Array.isArray(data) ? data : data.results) ?? []) as Raw[]
        const seen = new Set(rows.map((t) => t.reference).filter(Boolean))
        const quoteRows: JobTicket[] = []
        for (const row of quotes) {
          const flat = (row.client_request ?? row) as Raw
          const attention = row.needs_attention === true || row.attention === true
          const ticket = normaliseTicket({
            id: row.id,
            code: row.code,
            quote_request_id: row.id,
            reference: row.code,
            title:
              str(flat.product_type) ||
              str(flat.title) ||
              str(row.managed_job_title) ||
              'Print request',
            buyer: { first_name: str(row.customer_name), last_name: '' },
            current_stage: 'quote',
            stage_percent: row.has_response ? 40 : 10,
            status: attention ? 'pending' : 'quote_pending',
            next_action: attention
              ? { actor: 'manager', key: 'prepare_quote', label: 'Prepare quotation' }
              : { actor: 'buyer', key: 'none', label: 'Awaiting your quotation' },
            created_at: str(row.created_at) || null,
          } as unknown as Raw)
          if (ticket.reference && seen.has(ticket.reference)) continue
          if (ticket.reference) seen.add(ticket.reference)
          quoteRows.push(ticket)
        }
        // Quote stage first (oldest work waiting on you), then production jobs.
        return [...quoteRows, ...rows]
      } catch (err) {
        console.warn('[jobs] /calculator/buyer-quotes/ unavailable:', err)
        return rows
      }
    },

    /**
     * Buyers see the QUOTE stage too: a quote request with no ManagedJob yet
     * is absent from `/managed-jobs/`, so a manager's reply on a quote-stage
     * request would never appear in "My Job Tickets". Merge the buyer's own
     * quote requests from `/calculator/buyer-quotes/` (deduped by reference;
     * the ManagedJob row wins once the job exists).
     */
    async mergeBuyerQuoteRequests(rows: JobTicket[]): Promise<JobTicket[]> {
      const auth = useAuthStore()
      if (auth.activeRole !== 'buyer') return rows
      try {
        const api = useApi()
        const data = await api.get<Raw[]>('/calculator/buyer-quotes/', { silent: true })
        const seen = new Set(rows.map((t) => t.reference.toUpperCase()).filter(Boolean))
        const quoteRows: JobTicket[] = []
        for (const item of Array.isArray(data) ? data : []) {
          if (str(item.item_type) !== 'quote_request') continue
          const request = (item.quote_request ?? {}) as Raw
          const latest = (request.latest_response ?? null) as Raw | null
          const price = latest && latest.total != null
            ? {
                legacy_type: 'quote',
                code: str(latest.quote_reference),
                status: str(latest.status),
                price: { amount: latest.total, currency: 'KES' },
              }
            : null
          const ticket = normaliseTicket({
            ticket: item.ticket,
            reference: str(request.request_reference),
            quote_request_id: request.id,
            title:
              titleFromSpec(
                request.spec_summary ?? (request.request_snapshot as Raw | undefined)?.title,
                `Print request #${str(request.id) || str(request.request_reference)}`,
              ),
            buyer: { first_name: 'Your', last_name: 'request' },
            status: str(request.status) || 'pending',
            quote: price,
            attention: item.attention,
            needs_attention: item.needs_attention,
            created_at: str(item.created_at) || null,
            updated_at: str(item.updated_at) || null,
          } as unknown as Raw)
          const key = ticket.reference.toUpperCase()
          if (!key || seen.has(key)) continue
          seen.add(key)
          quoteRows.push(ticket)
        }
        return [...quoteRows, ...rows]
      } catch (err) {
        console.warn('[jobs] /calculator/buyer-quotes/ unavailable:', err)
        return rows
      }
    },

    /**
     * Live refresh for the shared connection: re-pull the list without
     * touching `loading` (no skeleton flash) and swap in the new rows.
     */
    async refreshSilent() {
      try {
        const api = useApi()
        const data = await api.get<Paginated<JobTicket> | Raw[]>('/managed-jobs/', { silent: true })
        lastManagedRows = (Array.isArray(data) ? data : data.results) as Raw[]
        const rows = lastManagedRows.map((j) => normaliseTicket(j))
        const next = await this.mergeBuyerQuoteRequests(
          await this.mergeManagerQuotePipeline(rows),
        )
        const signature = next.map((t) => t.reference).join('|')
        const current = this.items.map((t) => t.reference).join('|')
        if (signature !== current || next.length !== this.items.length) {
          this.items = next
        }
      } catch {
        // Keep the last good list during transient failures (old-UI behaviour).
      }
    },

    async fetchTracked() {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const data = await api.get<Paginated<JobTicket> | Raw[]>('/managed-jobs/tracked/')
        this.items = (Array.isArray(data) ? data : data.results).map((j) =>
          normaliseTicket(j as unknown as Raw),
        )
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load tracked jobs.'
      } finally {
        this.loading = false
      }
    },

    /** Load the role-projected ticket, its quote card, thread and timeline. */

    async fetchByReference(reference: string) {
      this.loadingCurrent = true
      this.error = null
      this.current = null
      // Never keep a failed reference: live ticks would retry a dead URL forever.
      this.ticketReference = null
      try {
        const api = useApi()
        let endpointRef = reference.trim()
        const numeric = /^\d+$/.test(endpointRef)
        // A bare number from a managed-job link is a ManagedJob id. Resolve it
        // from the list we already hold before asking /tickets/<n>/, which
        // would read the same number as a QuoteRequest id.
        const knownRef = numeric ? managedRowReference(lastManagedRows, endpointRef) : null
        if (knownRef) endpointRef = knownRef
        let raw: Raw
        try {
          // The API resolves numeric job / quote-request / assignment IDs via
          // its own `/tickets/<numeric>/` fallback. Let the server own identity
          // resolution — the client cannot see every assignment a link targets.
          raw = await api.get<Raw>(`/tickets/${encodeURIComponent(endpointRef)}/`)
        } catch (err) {
          // 404: numeric id unknown to the server's resolver. 403: the id
          // collides with a different ticket the caller cannot open (namespace
          // overlap between managed-job / assignment / quote-request ids). Both
          // retry via the caller's own managed-job list.
          const status = (err as { status?: number }).status
          if (!numeric || (status !== 404 && status !== 403)) throw err
          // Fallback for backends without the numeric route: resolve from
          // `/managed-jobs/` (cached) and retry with the canonical reference.
          let resolved = referenceFromId(lastManagedRows, endpointRef)
          if (!resolved) {
            const data = await api.get<Paginated<Raw> | Raw[]>('/managed-jobs/')
            lastManagedRows = (Array.isArray(data) ? data : data.results) as Raw[]
            resolved = referenceFromId(lastManagedRows, endpointRef)
          }
          if (!resolved) throw err
          endpointRef = resolved
          raw = await api.get<Raw>(`/tickets/${encodeURIComponent(endpointRef)}/`)
        }
        this.current = normaliseTicket(raw)
        this.ticketReference = this.current.reference || endpointRef
        this.jobId = this.current.id || null
        this.quoteRequestId = Number(raw.quote_request_id ?? 0) || null
        this.nextAction = this.current.next_action
        this.events = ((raw.timeline ?? []) as Raw[]).map(normaliseTimelineEvent)
        this.messages = ((raw.thread ?? []) as Raw[]).map(normaliseThreadItem)
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Job Ticket not found.'
      } finally {
        this.loadingCurrent = false
      }
    },

    /** Re-read the current ticket (after an action or a message). */
    async refreshCurrent() {
      if (!this.ticketReference) return
      await this.fetchByReference(this.ticketReference)
    },

    /**
     * Perform the single server-declared next action.
     * `code` comes from the ticket's own next_action — never invented here.
     * The backend validates the code against its resolver and rejects stale
     * or replayed codes.
     */
    async performNextAction(code: string, note = '', extra: Record<string, unknown> = {}) {
      if (!this.jobId) throw new Error('This Job Ticket has no production job yet.')
      this.actionInProgress = true
      this.actionError = null
      try {
        const api = useApi()
        await api.post(`/managed-jobs/${this.jobId}/actions/next/`, {
          code,
          note,
          ...extra,
        })
        await this.refreshCurrent()
      } catch (err) {
        this.actionError = (err as { message?: string }).message ?? 'Action failed.'
        throw err
      } finally {
        this.actionInProgress = false
      }
    },

    /** Post a message to the ticket conversation (server returns the bundle). */
    async sendMessage(body: string, _file?: File | null) {
      if (!this.jobId) throw new Error('This Job Ticket has no production job yet.')
      const api = useApi()
      await api.post(`/managed-jobs/${this.jobId}/messages/`, { body })
      await this.refreshCurrent()
    },

    /** Initiate M-Pesa STK push — never treated as a completed payment. */
    async initiatePayment(jobId: number, phone: string) {
      const api = useApi()
      return api.post(`/managed-jobs/${jobId}/payments/mpesa/stk-push/`, {
        phone_number: phone,
      })
    },

    async queryPayment(jobId: number) {
      const api = useApi()
      return api.post(`/managed-jobs/${jobId}/payments/mpesa/query/`)
    },

    async fetchArtworkWorkflow(jobId: number) {
      const api = useApi()
      return api.get(`/managed-jobs/${jobId}/artwork/workflow/`)
    },

    async respondArtworkConfirmation(jobId: number, approved: boolean, note?: string) {
      const api = useApi()
      return api.post(`/managed-jobs/${jobId}/artwork-confirmation/respond/`, {
        approved,
        note: note ?? null,
      })
    },

    /** Buyer accepts a sent quote — the quote workflow, not a card action. */
    async acceptQuote(quoteLegacyId: number, legacyType: string) {
      const api = useApi()
      if (legacyType !== 'quote') {
        throw new Error('The manager has not sent a quote yet.')
      }
      return api.post(`/client/responses/${quoteLegacyId}/accept/`)
    },

    async advanceAssignment(assignmentId: number, code: string, extra: Record<string, unknown> = {}) {
      const api = useApi()
      return api.post(`/job-assignments/${assignmentId}/advance/`, { code, ...extra })
    },
  },
})
