import { ofetch } from 'ofetch'
import type { FetchOptions } from 'ofetch'
import type { ApiError } from '~/types'
import { useAuthStore } from '~/stores/auth'
import { ROLE_TO_BACKEND_ROLE } from '~/utils/roles'

/**
 * Central API client for the Django REST Framework backend.
 *
 * - Cookie-based JWT (access + refresh in httpOnly cookies), matching
 *   `accounts/views.py` (`CookieTokenObtainPairView`, `CookieTokenRefreshView`).
 * - CSRF token read from the auth cookie and sent as `X-CSRFToken`.
 * - Active-role header so the backend can resolve the tenancy context.
 * - One transparent refresh on 401, then a single retry.
 * - Normalised `ApiError` for consistent UI error states.
 *
 * No endpoint names are invented here: every path used by the app is listed in
 * `docs/api-integration-map.md` and corresponds to `printy_api/api/urls.py`.
 */

export interface ApiOptions {
  /** Skip the automatic 401 refresh (used by the refresh call itself). */
  noRefresh?: boolean
  /** Suppress the global error toast. */
  silent?: boolean
}

let refreshPromise: Promise<boolean> | null = null

/** Production API origin: `printy.ke` does not proxy /api to Django. */
const PRODUCTION_API_BASE = 'https://api.printy.ke/api'

/**
 * Browser API origin. The static bundle is supposed to bake in
 * `NUXT_PUBLIC_API_BASE`, but DO's push-to-deploy can build without that env —
 * in which case a relative `/api` hits `printy.ke/api/...` and 404s. Fall back
 * to the production API origin on the live domains; keep `/api` locally so the
 * dev proxy and first-party cookies still work.
 */
export function resolvePublicApiBase(configured: string, hostname: string): string {
  if (configured) return configured.replace(/\/+$/, '')
  if (hostname === 'printy.ke' || hostname === 'www.printy.ke') return PRODUCTION_API_BASE
  return '/api'
}

export function publicApiBase(): string {
  const configured = (useRuntimeConfig().public.apiBase as string) || ''
  return resolvePublicApiBase(configured, import.meta.client ? window.location.hostname : '')
}

function resolveBase(): string {
  if (import.meta.server) {
    return String(useRuntimeConfig().apiBase || PRODUCTION_API_BASE).replace(/\/+$/, '')
  }
  return publicApiBase()
}

function csrfToken(): string {
  if (import.meta.server) return ''
  // The backend issues its CSRF proof as `__Secure-printy-csrf`
  // (accounts/auth_cookies.py `AUTH_COOKIE_CSRF_NAME`, Domain=.printy.ke so the
  // static site can read it). `csrftoken` stays a fallback for plain Django
  // deployments / local proxies.
  const secure = /(?:^|;\s*)__Secure-printy-csrf=([^;]+)/.exec(document.cookie)
  if (secure?.[1]) return decodeURIComponent(secure[1])
  const match = /(?:^|;\s*)csrftoken=([^;]+)/.exec(document.cookie)
  const value = match?.[1]
  return value ? decodeURIComponent(value) : ''
}

export function roleHeader(): Record<string, string> {
  // Source of truth is the auth store's active role (the role switcher calls
  // auth.setRole). The legacy global is honoured only as an override.
  let role = (globalThis as unknown as { __printy_role__?: string })
    .__printy_role__
  if (!role) {
    try {
      role = useAuthStore().activeRole ?? undefined
    } catch {
      role = undefined
    }
  }
  if (!role) return {}
  const value = ROLE_TO_BACKEND_ROLE[role] ?? role
  return { 'X-Printy-Active-Role': value }
}

export function useApi() {
  const config = useRuntimeConfig()

  const client = ofetch.create({
    baseURL: resolveBase(),
    credentials: 'include',
    retry: 0,
    timeout: 20000,
    headers: {
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    onRequest({ options }) {
      const headers = new Headers((options.headers as HeadersInit | undefined) ?? undefined)
      const csrf = csrfToken()
      if (csrf) headers.set('X-CSRFToken', csrf)
      for (const [key, value] of Object.entries(roleHeader())) headers.set(key, value)
      options.headers = headers
    },
  })

  function toApiError(err: unknown): ApiError | null {
    const body = (err as { data?: Record<string, unknown> } | null)?.data
    const status = (err as { status?: number; response?: { status?: number } } | null)
    const statusCode = status?.status ?? status?.response?.status ?? 0
    if (!statusCode && !body) return null
    return normaliseError(statusCode, body)
  }

  function normaliseError(
    status: number,
    body?: Record<string, unknown>,
    fallback?: string,
  ): ApiError {
    // The backend's normalised error envelope is
    // { code, message, reason, field_errors, suggestions } (common.views), while
    // plain DRF errors carry { detail }. Accept both vocabularies.
    const detail =
      (body?.message as string | undefined) ??
      (body?.detail as string | undefined) ??
      (body?.error as string | undefined) ??
      fallback ??
      `Request failed (${status})`
    const fields: Record<string, string[]> | null = body
      ? Object.fromEntries(
          Object.entries(body)
            .filter(
              ([, v]) =>
                Array.isArray(v) || typeof v === 'string',
            )
            .map(([k, v]) => [k, Array.isArray(v) ? (v as string[]) : [String(v)]]),
        )
      : null
    return {
      status,
      code: (body?.code as string | undefined) ?? null,
      message: detail,
      fields: fields && Object.keys(fields).length ? fields : null,
    }
  }

  async function doRefresh(): Promise<boolean> {
    try {
      await client('/auth/token/refresh/', { method: 'POST' })
      return true
    } catch {
      return false
    }
  }

  async function request<T>(
    url: string,
    options: FetchOptions<'json'> & ApiOptions = {},
  ): Promise<T> {
    const { noRefresh, silent, ...rest } = options
    void silent
    try {
      return (await client<T>(url, rest as FetchOptions<'json'>)) as T
    } catch (err) {
      const apiErr = toApiError(err) ?? normaliseError(0, undefined, (err as Error).message)
      if (apiErr.status === 401 && !noRefresh) {
        // One refresh attempt per tick; concurrent callers share it.
        if (!refreshPromise) {
          refreshPromise = doRefresh().finally(() => {
            refreshPromise = null
          })
        }
        const ok = await refreshPromise
        if (!ok) {
          const auth = useAuthStore()
          auth.clearSession()
          throw normaliseError(401, undefined, 'Session expired. Sign in again.')
        }
        return (await client<T>(url, rest as FetchOptions<'json'>)) as T
      }
      // Surface the normalised ApiError (friendly detail, status, field
      // errors) instead of ofetch's raw "[POST] url: 403 Forbidden" line.
      throw apiErr
    }
  }

  const get = <T>(url: string, opts?: ApiOptions & { query?: Record<string, unknown> }) =>
    request<T>(url, { method: 'GET', ...opts })

  const post = <T>(url: string, body?: unknown, opts?: ApiOptions) =>
    request<T>(url, {
      method: 'POST',
      body: body as FetchOptions<'json'>['body'],
      ...opts,
    })

  const patch = <T>(url: string, body?: unknown, opts?: ApiOptions) =>
    request<T>(url, {
      method: 'PATCH',
      body: body as FetchOptions<'json'>['body'],
      ...opts,
    })

  const put = <T>(url: string, body?: unknown, opts?: ApiOptions) =>
    request<T>(url, {
      method: 'PUT',
      body: body as FetchOptions<'json'>['body'],
      ...opts,
    })

  const del = <T>(url: string, opts?: ApiOptions) =>
    request<T>(url, { method: 'DELETE', ...opts })

  /** Multipart upload (artwork, proofs, attachments). */
  const upload = <T>(url: string, form: FormData, opts?: ApiOptions) =>
    request<T>(url, {
      method: 'POST',
      body: form,
      ...opts,
    })

  /** Set the active role sent with every request. */
  function setRole(role: string | null) {
    ;(globalThis as unknown as { __printy_role__?: string }).__printy_role__ =
      role ?? ''
  }

  const apiBase = publicApiBase()

  return { client, request, get, post, patch, put, del, upload, setRole, apiBase }
}

export type ApiClient = ReturnType<typeof useApi>
