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
        // /auth/me/ is a flat payload whose `role` uses the backend
        // vocabulary (client/partner/production/super_admin) — normalise it
        // so every consumer (guards, menus, redirects) sees UI roles.
        const data = await api.get<Partial<User> & { user?: User; role?: string; active_role?: string }>('/auth/me/')
        this.user = (data.user ?? data) as User
        this.role = normaliseRole(data.role ?? data.active_role ?? null)
      } catch (err) {
        // 401 here simply means "no session yet" — not an error state.
        this.clearSession()
      } finally {
        this.loading = false
        this.bootstrapped = true
      }
    },

    async signIn(email: string, password: string) {
      this.loading = true
      this.error = null
      try {
        const api = useApi()
        await api.post('/auth/login/', { email, password })
        await this.fetchSession()
        return true
      } catch (err) {
        this.error = (err as { message?: string }).message ?? 'Sign in failed.'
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

    async confirmPasswordReset(uid: string, token: string, password: string) {
      const api = useApi()
      await api.post('/auth/password-reset/confirm/', {
        uid,
        token,
        new_password: password,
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
