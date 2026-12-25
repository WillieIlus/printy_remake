import type { Ref } from 'vue'

type Options = { method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: any; query?: Record<string, any> }

function csrfToken() {
  if (import.meta.server) return ''
  const match = document.cookie.match(/(?:^|;\s*)(?:__Secure-|__Host-)?printy-csrf=([^;]+)/)
  return match ? decodeURIComponent(match[1]!) : ''
}

/** The backend's readable marker that a session exists. It holds no token. */
function hasSessionHint() {
  return import.meta.client && /(?:^|;\s*)(?:__Secure-|__Host-)?printy-session=/.test(document.cookie)
}

let refreshing: Promise<boolean> | null = null

/** Where the browser reaches printy_api. Empty means this origin (the proxy). */
export function apiOrigin() {
  return originOf(useRuntimeConfig().public.apiBase as string)
}

export function fileUrl(url?: string | null) {
  return localUrl(url, apiOrigin())
}

/**
 * Calls printy_api, directly or through this app's /api proxy.
 * Django routes end in a slash, so paths are written that way.
 */
export async function api<T = any>(path: string, options: Options = {}): Promise<T> {
  const role = useState<string>('activeRole', () => '')
  // After the browser grants storage access, the proxy must not partition new cookies.
  const storage = useState<boolean>('storageAccess', () => false)
  const access = (): Record<string, string> => (storage.value ? { 'x-storage-access': '1' } : {})
  const origin = apiOrigin()
  const run = () => {
    const headers: Record<string, string> = { Accept: 'application/json', ...access() }
    const csrf = csrfToken()
    if (csrf) headers['X-CSRFToken'] = csrf
    if (role.value) headers['X-Printy-Active-Role'] = role.value
    return $fetch<T>(`${origin}/api/${path}`, { ...options, headers, credentials: 'include' }) as Promise<T>
  }
  try {
    return await run()
  } catch (error: any) {
    // On page load auth/me/ may find only the short-lived access cookie gone, so it can refresh too.
    const booting = path === 'auth/me/'
    if (error?.response?.status !== 401 || import.meta.server || (path.startsWith('auth/') && !(booting && hasSessionHint()))) throw error
    refreshing ??= $fetch(`${origin}/api/auth/token/refresh/`, {
      method: 'POST', body: {}, credentials: 'include', headers: { 'X-CSRFToken': csrfToken(), ...access() },
    }).then(() => true, () => false).finally(() => { refreshing = null })
    if (await refreshing) return await run()
    // The route guard decides whether this page needs a session.
    if (booting) throw error
    useState('authUser').value = null
    await navigateTo('/auth/sign-in')
    throw error
  }
}

/** Turns any backend error body into one readable sentence. */
export function errorMessage(error: any): string {
  const status = error?.response?.status
  const data = error?.data
  if (data && typeof data === 'object') {
    const fields = data.field_errors && Object.keys(data.field_errors).length ? data.field_errors : null
    if (fields) return Object.entries(fields).map(([k, v]) => `${k.replace(/_/g, ' ')}: ${[v].flat().join(' ')}`).join(' · ')
    for (const key of ['detail', 'message', 'error', 'reason']) if (typeof data[key] === 'string' && data[key]) return data[key]
    const parts = Object.entries(data).filter(([, v]) => Array.isArray(v) || typeof v === 'string')
    if (parts.length) return parts.map(([k, v]) => (k === 'non_field_errors' ? '' : `${k.replace(/_/g, ' ')}: `) + [v].flat().join(' ')).join(' · ')
  }
  if (status === 429) return 'Too many attempts. Wait a moment and try again.'
  if (!status || status >= 500) return 'Printy could not be reached. Please try again.'
  return 'That did not work. Please try again.'
}

/** Loads a resource in the browser and exposes loading, error and reload. */
export function useResource<T = any>(loader: () => Promise<T>) {
  const data = ref<T | null>(null) as Ref<T | null>
  const error = ref('')
  const loading = ref(true)
  const toast = useToast()
  async function reload() {
    error.value = ''
    try { data.value = await loader() }
    // Pages also reload by themselves. A dropped connection must not wipe the page and what is being typed in it.
    catch (e) { if (data.value == null) error.value = errorMessage(e); else toast.show(errorMessage(e), 'error') }
    finally { loading.value = false }
  }
  onMounted(reload)
  return { data, error, loading, reload }
}

/** Runs a mutation with a busy flag and toast feedback. */
export function useAction() {
  const busy = ref(false)
  const toast = useToast()
  async function run<T>(work: () => Promise<T>, success?: string): Promise<T | undefined> {
    if (busy.value) return
    busy.value = true
    try {
      const result = await work()
      if (success) toast.show(success)
      return result
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    } finally {
      busy.value = false
    }
  }
  return { busy, run }
}

export function useToast() {
  const toast = useState<{ text: string; kind: 'ok' | 'error' } | null>('toast', () => null)
  return {
    toast,
    show: (text: string, kind: 'ok' | 'error' = 'ok') => { toast.value = { text, kind } },
    clear: () => { toast.value = null },
  }
}

/** DRF returns either a bare array, {results: []} or a named list. */
export function asList(value: any, key = 'results'): any[] {
  if (Array.isArray(value)) return value
  return value?.[key] ?? []
}
