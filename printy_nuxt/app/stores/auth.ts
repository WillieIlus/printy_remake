import { defineStore } from 'pinia'
import type { AccountStatus, Role, User } from '~/types'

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
    activeRole: (s): Role | null =>
      (s.role as Role | null) ?? (s.user?.role ?? null),
    isBuyer: (s) => (s.role as Role) === 'buyer',
    isManager: (s) => (s.role as Role) === 'manager',
    isPrinter: (s) => (s.role as Role) === 'printer',
    isAdmin: (s) => (s.role as Role) === 'admin',
    accountStatus: (s): AccountStatus | null => s.user?.account_status ?? null,
    fullName: (s) =>
      s.user ? `${s.user.first_name} ${s.user.last_name}`.trim() : '',
    initials: (s) => {
      if (!s.user) return ''
      return `${s.user.first_name?.[0] ?? ''}${s.user.last_name?.[0] ?? ''}`.toUpperCase()
    },
  },

  actions: {
    setRole(role: string | null) {
      this.role = role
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
        const data = await api.get<{ user: User; role: Role }>('/auth/me/')
        this.user = data.user ?? data
        this.role = data.role ?? this.user.role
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
        await api.post(path, payload)
        return true
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Registration failed.'
        return false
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
