import { defineStore } from 'pinia'
import type {
  AdminDashboardPayload,
  AdminDisputeRow,
  AdminManagerRow,
  AdminPaymentRow,
  AdminShopRow,
  AdminUserDetail,
  AdminUserRow,
  Paginated,
} from '~/types'

interface AdminState {
  users: AdminUserRow[]
  total: number
  loading: boolean
  error: string | null
  saving: boolean
  dashboard: AdminDashboardPayload | null
  managerRows: AdminManagerRow[]
  shopRows: AdminShopRow[]
  disputes: AdminDisputeRow[]
  payments: AdminPaymentRow[]
}

function resultsOf<T>(data: Paginated<T> | T[]): T[] {
  return Array.isArray(data) ? data : data.results
}

function countOf<T>(data: Paginated<T> | T[]): number {
  return Array.isArray(data) ? data.length : data.count
}

/**
 * Admin store.
 *
 * Verified against the backend admin surface:
 * - `GET /admin/users/` (+ `search`, `role`, `is_active`, `verification_status`,
 *   `page`, `page_size`) and the rich `GET /admin/users/<pk>/` detail whose
 *   `audit_history` is embedded in the payload.
 * - `POST /admin/verifications/managers/<user_id>/decision/` and
 *   `POST /admin/verifications/printers/<shop_id>/decision/` with
 *   `{ decision: 'approve' | 'reject', reason }` (reason required on reject).
 * - `POST /admin/disputes/<job_id>/resolve/` with
 *   `{ resolution: 'release' | 'dismiss' | 'refund', reason }`.
 * - `POST /admin/payments/<id>/resolve-review/` with
 *   `{ resolution: 'confirm_paid' | 'mark_failed', reason, receipt_number?, amount? }`.
 *
 * The backend deliberately exposes no suspend/restrict endpoint for user
 * accounts, so this store performs no account mutation beyond verification
 * decisions.
 */
export const useAdminStore = defineStore('admin', {
  state: (): AdminState => ({
    users: [],
    total: 0,
    loading: false,
    error: null,
    saving: false,
    dashboard: null,
    managerRows: [],
    shopRows: [],
    disputes: [],
    payments: [],
  }),

  getters: {
    countsByRole: (s) => {
      const counts: Record<string, number> = { buyer: 0, manager: 0, printer: 0, admin: 0 }
      s.users.forEach((u) => {
        counts[u.role] = (counts[u.role] ?? 0) + 1
      })
      return counts
    },
  },

  actions: {
    async fetchUsers(params: Record<string, string | number | undefined> = {}) {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const data = await api.get<Paginated<AdminUserRow> | AdminUserRow[]>('/admin/users/', {
          query: params,
        })
        this.users = resultsOf(data)
        this.total = countOf(data)
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load users.'
      } finally {
        this.loading = false
      }
    },

    async fetchUser(id: number): Promise<AdminUserDetail> {
      const api = useApi()
      return api.get<AdminUserDetail>(`/admin/users/${id}/`)
    },

    async fetchDashboard() {
      const api = useApi()
      this.dashboard = await api.get<AdminDashboardPayload>('/dashboard/admin/')
    },

    async fetchManagerVerifications(status = 'pending') {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const data = await api.get<Paginated<AdminManagerRow> | AdminManagerRow[]>(
          '/admin/verifications/managers/',
          { query: { status } },
        )
        this.managerRows = resultsOf(data)
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load manager verifications.'
      } finally {
        this.loading = false
      }
    },

    /** `reason` is required by the backend when rejecting. */
    async decideManagerVerification(userId: number, decision: 'approve' | 'reject', reason: string) {
      if (decision === 'reject' && !reason.trim()) throw new Error('A rejection reason is required.')
      this.saving = true
      try {
        const api = useApi()
        return await api.post(`/admin/verifications/managers/${userId}/decision/`, {
          decision,
          reason,
        })
      } finally {
        this.saving = false
      }
    },

    async fetchShopVerifications(status = 'pending') {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const data = await api.get<Paginated<AdminShopRow> | AdminShopRow[]>(
          '/admin/verifications/printers/',
          { query: { status } },
        )
        this.shopRows = resultsOf(data)
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load shop verifications.'
      } finally {
        this.loading = false
      }
    },

    async decideShopVerification(shopId: number, decision: 'approve' | 'reject', reason: string) {
      if (decision === 'reject' && !reason.trim()) throw new Error('A rejection reason is required.')
      this.saving = true
      try {
        const api = useApi()
        return await api.post(`/admin/verifications/printers/${shopId}/decision/`, {
          decision,
          reason,
        })
      } finally {
        this.saving = false
      }
    },

    async fetchDisputes() {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const data = await api.get<Paginated<AdminDisputeRow> | AdminDisputeRow[]>('/admin/disputes/')
        this.disputes = resultsOf(data)
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load disputes.'
      } finally {
        this.loading = false
      }
    },

    /** `release` and `refund` require a reason server-side; `dismiss` does not. */
    async resolveDispute(jobId: number, resolution: 'release' | 'dismiss' | 'refund', reason: string) {
      if (resolution !== 'dismiss' && !reason.trim()) {
        throw new Error('A resolution reason is required.')
      }
      this.saving = true
      try {
        const api = useApi()
        return await api.post(`/admin/disputes/${jobId}/resolve/`, { resolution, reason })
      } finally {
        this.saving = false
      }
    },

    async fetchPayments(params: Record<string, string | number | undefined> = {}) {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const data = await api.get<Paginated<AdminPaymentRow> | AdminPaymentRow[]>('/admin/payments/', {
          query: params,
        })
        this.payments = resultsOf(data)
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Could not load payments.'
      } finally {
        this.loading = false
      }
    },

    /**
     * Resolve a needs_review payment. `confirm_paid` carries the M-Pesa
     * receipt (and amount when the reported amount differed).
     */
    async resolvePaymentReview(
      paymentId: number,
      payload: {
        resolution: 'confirm_paid' | 'mark_failed'
        reason: string
        receipt_number?: string
        amount?: string | number
        override_reason?: string
      },
    ) {
      if (!payload.reason.trim()) throw new Error('A decision reason is required.')
      if (payload.resolution === 'confirm_paid' && !String(payload.receipt_number ?? '').trim()) {
        throw new Error('The M-Pesa receipt number is required to confirm payment.')
      }
      this.saving = true
      try {
        const api = useApi()
        return await api.post(`/admin/payments/${paymentId}/resolve-review/`, payload)
      } finally {
        this.saving = false
      }
    },
  },
})
