export function money(value: unknown, currency = 'KES') {
  if (value === null || value === undefined || value === '') return '—'
  const n = Number(value)
  if (Number.isNaN(n)) return String(value)
  return `${currency || 'KES'} ${n.toLocaleString('en-KE', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`
}

export function dateTime(value?: string | null) {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' })
}

export function words(value?: string | null) {
  if (!value) return ''
  const text = String(value).replace(/[_-]+/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function tone(status?: string | null) {
  const s = String(status || '').toLowerCase()
  if (/(complet|paid|deliver|accept|confirm|approv|releas|verified|done|ready)/.test(s)) return 'status-green'
  if (/(reject|declin|cancel|fail|disput|issue|expired|overdue)/.test(s)) return 'status-red'
  if (/(pending|awaiting|review|unpaid|draft|hold)/.test(s)) return 'status-amber'
  if (/(production|print|finish|progress|sent|assign|dispatch|active|quot)/.test(s)) return 'status-blue'
  return 'status-neutral'
}

/** Backend file links are absolute to the API host.
 *  In dev (relative API base) they are served through this origin's proxy;
 *  in a static build (absolute API base) they stay on the API host. */
export function localUrl(url?: string | null) {
  if (!url) return ''
  const apiBase = (typeof useRuntimeConfig === 'function' ? String((useRuntimeConfig() as any)?.public?.apiBase || '') : '') || '/api'
  if (/^https?:\/\//.test(url)) {
    if (apiBase.startsWith('/')) return url.replace(/^https?:\/\/[^/]+(?=\/(api|media)\/)/, '')
    return url
  }
  if (apiBase.startsWith('http') && url.startsWith('/')) return `${apiBase.replace(/\/$/, '')}${url}`
  return url
}

/** Maps the backend's deep links (/app/...) onto this app's routes. */
export function appRoute(url?: string | null): string {
  if (!url) return ''
  const u = new URL(url, 'http://app.local')
  const p = u.pathname.replace(/\/$/, '')
  let m: RegExpMatchArray | null
  // Buyer "orders" links carry a request id when marked ?type=request, otherwise a job id.
  if ((m = p.match(/^\/app\/buyer\/orders\/(\d+)/))) return u.searchParams.get('type') === 'request' ? `/buyer/quotes/${m[1]}` : `/buyer/jobs/${m[1]}`
  if ((m = p.match(/^\/app\/buyer\/jobs\/(\d+)/))) return `/buyer/jobs/${m[1]}`
  if ((m = p.match(/^\/app\/buyer\/(?:requests|quotes)\/(\d+)/))) return `/buyer/quotes/${m[1]}`
  if (p.startsWith('/app/buyer')) return u.searchParams.get('tab') === 'quote' ? '/buyer/quotes' : '/buyer'
  if ((m = p.match(/^\/app\/manager\/quotes\/(\d+)/))) return `/manager/quotes/${m[1]}`
  if ((m = p.match(/^\/app\/manager\/jobs\/(\d+)/))) return `/manager/jobs/${m[1]}`
  if (p.startsWith('/app/manager')) {
    if (u.searchParams.get('job')) return `/manager/jobs/${u.searchParams.get('job')}`
    if (u.searchParams.get('quote_request')) return `/manager/quotes/${u.searchParams.get('quote_request')}`
    return '/manager'
  }
  if (p.startsWith('/app/printer/rates') || p.startsWith('/app/printer/shop')) return '/printer/shop'
  if ((m = p.match(/^\/app\/printer\/jobs\/(\d+)/))) return `/printer/jobs?assignment=${m[1]}`
  if (p.startsWith('/app/printer')) return '/printer/jobs'
  if (p.startsWith('/app/admin')) return '/admin'
  if (p === '/app/client-invite') return `/client-invite${u.search}`
  if (p === '/quotes') return '/'
  return p.startsWith('/app') ? '/' : `${u.pathname}${u.search}${u.hash}`
}

export const PHONE_PATTERN = /^(?:\+?254|0)(?:7|1)\d{8}$/
export function normalisePhone(value: string) {
  return value.replace(/[\s()-]/g, '').replace(/^\+/, '').replace(/^0/, '254')
}

/**
 * The printer's product name. For some jobs the backend fills this with a next-step
 * sentence instead of a product key, which is not shown as a product.
 */
export function productName(value?: unknown) {
  return typeof value === 'string' && /^[a-z0-9_-]+$/i.test(value) ? words(value) : ''
}

/** A declined offer can leave the request "responded"; show what happened to the offer. */
export function quoteStatus(q: any): { status: string; label: string } {
  if (['rejected', 'declined'].includes(q?.latest_response?.status)) return { status: 'rejected', label: 'Declined' }
  return { status: q?.status, label: q?.status_label }
}
