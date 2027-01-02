import { defineStore } from 'pinia'
import type { AccountStatus, Role, User } from '~/types'
import { normaliseRole } from '~/utils/roles'

interface AuthState {
  user: User | null
  role: string | null
  bootstrapped: boolean
  loading: boolean
  error: string | null
}

/**
 * Pull a human-readable message out of the API client's thrown error.
 *
 * The Django error handler returns an envelope like
 * `{ code, message, field_errors }`; DRF validation errors may instead use
 * `detail` (string, array or object). `ofetch` exposes the parsed body on
 * `err.data`, while `err.message` is only the generic `[POST] … 400` line.
 */
export function authErrorMessage(err: unknown, fallback: string): string {
  const e = err as {
    data?: {
      message?: unknown
      detail?: unknown
      non_field_errors?: unknown
    }
    message?: string
  } | null | undefined

  const detail = e?.data?.message ?? e?.data?.detail ?? e?.data?.non_field_errors

  if (typeof detail === 'string' && detail.trim()) return detail

  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((d) => (typeof d === 'string' ? d : ((d as { message?: string })?.message ?? '')))
      .filter(Boolean)
      .join(' ')
  }

  if (detail && typeof detail === 'object') {
    const first = Object.values(detail as Record<string, unknown>)
      .flat()
      .find((v): v is string => typeof v === 'string' && !!v.trim())
    if (first) return first
  }

  return e?.message || fallback
}

/** Body of a 201 from POST /auth/register/<kind>/ (accounts/views.py RegisterView). */
export interface RegistrationResult {
  detail: string
  email: string
  verification_required: boolean
  resend_available: boolean
  activation_email_sent: boolean
  /** Set to 'printer_applicant' for printer sign-ups (accounts/views.py). */
  signup_intent?: string
}

/**
 * Authentication store. The backend holds the JWT in httpOnly cookies, so this
 * store keeps only the *identity* and the derived role — never a token.
 */
export const useAuthStore = defineStore('auth', {
  state: (): AuthState => ({
    user: null,
    role: null,
    bootstrapped: false,
    loading: false,
    error: null,
  }),

  getters: {
    isAuthenticated: (s) => s.user !== null,
    currentUser: (s) => s.user,
    activeRole: (s): Role | null => normaliseRole(s.role) ?? normaliseRole(s.user?.role),
    /** Roles the account actually holds (GET /auth/me/ `roles`), UI vocabulary. */
    heldRoles: (s): Role[] => {
      const raw = (s.user as unknown as { roles?: unknown } | null)?.roles
      const mapped = Array.isArray(raw)
        ? raw.map((value) => normaliseRole(String(value))).filter((r): r is Role => r !== null)
        : []
      const unique = [...new Set(mapped)]
      if (unique.length) return unique
      const active = normaliseRole(s.role) ?? normaliseRole(s.user?.role)
      return active ? [active] : []
    },
    isBuyer: (s) => normaliseRole(s.role) === 'buyer',
    isManager: (s) => normaliseRole(s.role) === 'manager',
    isPrinter: (s) => normaliseRole(s.role) === 'printer',
    isAdmin: (s) => normaliseRole(s.role) === 'admin',
    accountStatus: (s): AccountStatus | null => s.user?.account_status ?? null,
    fullName: (s) => {
      if (!s.user) return ''
      const joined = `${s.user.first_name ?? ''} ${s.user.last_name ?? ''}`.trim()
      // Accounts signed up before/without first/last still carry `name`.
      return joined || (s.user.name ?? '').trim()
    },
    initials: (s) => {
      if (!s.user) return ''
      return `${s.user.first_name?.[0] ?? ''}${s.user.last_name?.[0] ?? ''}`.toUpperCase()
    },
  },

  actions: {
    /**
     * Select the active role. Roles the account does not hold are ignored, so the
     * app never sends an X-Printy-Active-Role the backend will reject with 403.
     * Before the session loads (no user yet) the value is accepted as-is.
     */
    setRole(role: string | null) {
      const next = normaliseRole(role)
      if (next && this.user && this.heldRoles.length && !this.heldRoles.includes(next) && !this.heldRoles.includes('admin')) {
        return
      }
      this.role = role
    },

    /**
     * Create the account's print shop (POST /shops/). The backend promotes the
     * owner to the production role in the same request, so the session is
     * refreshed afterwards.
     */
    async createShop(name: string) {
      const api = useApi()
      const shop = await api.post<{ id: number; name: string; slug: string }>('/shops/', {
        name: name.trim(),
      })
      await this.fetchSession()
      return shop
    },

    clearSession() {
      this.user = null
      this.role = null
      this.error = null
    },

    async fetchSession() {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        // /auth/me/ is a flat payload whose `role` uses the backend
        // vocabulary (client/partner/production/super_admin) — normalise it
        // so every consumer (guards, menus, redirects) sees UI roles.
        const data = await api.get<Partial<User> & { user?: User; role?: string; active_role?: string; primary_role?: string }>('/auth/me/')
        this.user = (data.user ?? data) as User
        // The selected role wins: a multi-role account must not be reset to its
        // primary role on refresh. Fall back to the primary role only when no
        // active role is returned.
        this.role = normaliseRole(data.active_role ?? data.role ?? data.primary_role ?? null)
      } catch (err) {
        // 401 here simply means "no session yet" — not an error state.
        this.clearSession()
      } finally {
        this.loading = false
        this.bootstrapped = true
      }
    },

    async signIn(
      identifier: string,
      password: string,
      method: 'email' | 'phone' = 'email',
    ) {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        // The backend accepts either { email, password } or { phone, password }
        // (verified phone numbers). Sending the identifier under the wrong key
        // makes an email-only lookup miss phone-first accounts.
        const payload =
          method === 'phone'
            ? { phone: identifier, password }
            : { email: identifier, password }
        await api.post('/auth/login/', payload)
        await this.fetchSession()
        return true
      } catch (err) {
        this.error = authErrorMessage(
          err,
          'Sign in failed. Check your details and try again.',
        )
        return false
      } finally {
        this.loading = false
      }
    },

    async signOut() {
      const api = useApi()
      try {
        await api.post('/auth/logout/', {}, { silent: true })
      } catch {
        // Clearing locally is correct even if the network call failed.
      }
      this.clearSession()
      await navigateTo('/auth/sign-in')
    },

    /**
     * Create the account. Returns the backend's registration result (201 body:
     * `email`, `verification_required`, ...) or null on failure. Sign-up does
     * not start a session: with mandatory email verification the user must
     * open the emailed link before they can sign in.
     */
    async register(payload: Record<string, unknown>, kind: 'buyer' | 'manager' | 'printer') {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        const path =
          kind === 'buyer'
            ? '/auth/register/client/'
            : kind === 'manager'
              ? '/auth/register/partner/'
              : '/auth/register/production/'
        return await api.post<RegistrationResult>(path, payload)
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Registration failed.'
        return null
      } finally {
        this.loading = false
      }
    },

    async requestPasswordReset(email: string) {
      const api = useApi()
      await api.post('/auth/password-reset/', { email })
    },

    // The backend's PasswordResetConfirmView accepts the allauth opaque key
    // from the reset email link (/auth/reset-password?key=<uidb36-key>) and
    // the new password as `password`.
    async confirmPasswordReset(key: string, password: string) {
      const api = useApi()
      await api.post('/auth/password-reset/confirm/', {
        key,
        password,
      })
    },

    async changePassword(current: string, next: string) {
      const api = useApi()
      await api.post('/auth/password-change/', {
        current_password: current,
        new_password: next,
      })
    },

    async updateProfile(payload: Record<string, unknown>) {
      const api = useApi()
      const user = await api.patch<User>('/auth/me/', payload)
      this.user = user
    },

    /** Re-pull /auth/me after server-side changes (avatar upload, phone verify). */
    async refreshUser() {
      const api = useApi()
      this.user = await api.get<User>('/auth/me/')
    },
  },
})
