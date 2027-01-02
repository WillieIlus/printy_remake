import { defineStore } from 'pinia'
import type {
  ManagerSummary,
  Paginated,
  PrinterSummary,
  ProductionMatch,
  Quote,
  QuoteRequest,
} from '~/types'

interface QuotesState {
  requests: QuoteRequest[]
  currentRequest: QuoteRequest | null
  quotes: Quote[]
  managers: ManagerSummary[]
  printers: PrinterSummary[]
  /** Shop matches from POST /partner/production-matches/. */
  matches: ProductionMatch[]
  pricingSnapshot: Record<string, unknown> | null
  loading: boolean
  error: string | null
  submitting: boolean
}

/** Response of POST /intake/submit/ (workflow_views.IntakeSubmitView). */
export interface IntakeSubmitResult {
  intake_id: number
  intake_reference: string
  manager_name?: string
  expected_response_by?: string | null
  already_submitted?: boolean
}

type Raw = Record<string, unknown>

function mapMatch(row: Raw): ProductionMatch {
  return {
    shopId: Number(row.shop_id ?? 0),
    name: String(row.shop_display_name ?? row.shop_name ?? row.name ?? 'Shop'),
    slug: (row.shop_slug as string | null) ?? null,
    location: (row.location_summary ?? row.shop_location ?? null) as string | null,
    productionCost: row.production_cost != null ? Number(row.production_cost) : null,
    priceAvailable: Boolean(row.price_available),
    priceStatus: String(row.price_status ?? ''),
    eligible: row.eligible !== false,
    ineligibleReason: (row.ineligible_reason as string | null) ?? null,
    turnaroundLabel: (row.turnaround_label as string | null) ?? null,
    recommended: Boolean(row.is_recommended),
    notes: [
      ...((row.capability_notes as string[] | undefined) ?? []),
      ...((row.missing_spec_warnings as string[] | undefined) ?? []),
    ],
  }
}

/**
 * Quote store.
 *
 * The pricing chain is quote-first: load the request with its calculator
 * snapshot, match production shops (`POST /partner/production-matches/`),
 * preview the frozen split (`POST /pricing/quote-financials/preview/`), then
 * create + send the manager quote (`POST /manager-quotes/`). Acceptance and
 * payment stay on the buyer side of the Job Ticket.
 */
export const useQuotesStore = defineStore('quotes', {
  state: (): QuotesState => ({
    requests: [],
    currentRequest: null,
    quotes: [],
    managers: [],
    printers: [],
    matches: [],
    pricingSnapshot: null,
    loading: false,
    error: null,
    submitting: false,
  }),

  getters: {
    pendingRequests: (s) => s.requests.filter((r) => r.status === 'pending'),
  },

  actions: {
    async fetchRequests() {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const data = await api.get<Paginated<QuoteRequest> | QuoteRequest[]>('/workflow/quote-requests/')
        this.requests = (Array.isArray(data) ? data : data.results) as QuoteRequest[]
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load quote requests.'
      } finally {
        this.loading = false
      }
    },

    async fetchRequest(id: number): Promise<QuoteRequest> {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        this.currentRequest = await api.get<QuoteRequest>(`/workflow/quote-requests/${id}/`)
        return this.currentRequest
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load the request.'
        throw err
      } finally {
        this.loading = false
      }
    },

    async fetchManagers() {
      const api = useApi()
      const data = await api.get<Paginated<ManagerSummary> | ManagerSummary[]>(
        '/intake/recommended-managers/',
      )
      this.managers = (Array.isArray(data) ? data : data.results) as ManagerSummary[]
    },

    /**
     * Load the request detail, then match shops for its calculator snapshot.
     * The request's `request_snapshot` carries the calculator inputs the
     * matcher needs; without them the matcher cannot run.
     */
    async fetchProductionMatches(requestId: number): Promise<ProductionMatch[]> {
      this.loading = true
      this.error = null
      this.matches = []
      try {
        const request = await this.fetchRequest(requestId)
        const snapshot = (request.request_snapshot ?? {}) as Raw
        const inputs = (snapshot.calculator_inputs_snapshot ?? snapshot) as Raw
        if (!inputs || Object.keys(inputs).length === 0) {
          throw new Error('This request has no calculator inputs to match against.')
        }
        const api = useApi()
        const data = await api.post<Raw>('/partner/production-matches/', inputs)
        this.pricingSnapshot = (data.pricing_snapshot ?? null) as Raw | null
        const rows = (data.results ?? []) as Raw[]
        this.matches = rows.map(mapMatch)
        return this.matches
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not match production shops.'
        throw err
      } finally {
        this.loading = false
      }
    },

    /**
     * Create (and by default send) the manager calculator quote.
     * `POST /manager-quotes/` — owner-only; returns the record payload with
     * the plain share token when a new token is minted.
     */
    async createManagerQuote(payload: Record<string, unknown>) {
      const api = useApi()
      return api.post<Raw>('/manager-quotes/', payload)
    },

    async fetchManagerQuote(id: string | number) {
      const api = useApi()
      return api.get<Raw>(`/manager-quotes/${id}/`)
    },

    async submitRequest(payload: Record<string, unknown>) {
      this.submitting = true
      this.error = null
      try {
        const api = useApi()
        return await api.post<IntakeSubmitResult>('/intake/submit/', payload)
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not submit the request.'
        throw err
      } finally {
        this.submitting = false
      }
    },

    async selectManager(jobRef: string, managerPublicId: string) {
      const api = useApi()
      return api.post(`/managed-jobs/${encodeURIComponent(jobRef)}/assign-manager/`, {
        manager_public_id: managerPublicId,
      })
    },

    async acceptQuote(quoteId: number) {
      const api = useApi()
      return api.post<Quote>(`/client/responses/${quoteId}/accept/`)
    },

    async rejectQuote(responseId: number, reason: string, message?: string) {
      const api = useApi()
      // The server's reject action takes { reason } plus an optional message —
      // the reply endpoint's message/message_type contract does not apply here.
      return api.post(`/client/responses/${responseId}/reject/`, {
        reason,
        ...(message ? { message } : {}),
      })
    },
  },
})
