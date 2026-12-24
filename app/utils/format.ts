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
  if (/(pending|awaiting|review|unpaid|draft|hold|qc)/.test(s)) return 'status-amber'
  if (/(production|print|finish|progress|sent|assign|dispatch|active|quot)/.test(s)) return 'status-blue'
  return 'status-neutral'
}

/** Points a backend file link at this origin, or at the API's own origin on static hosting. */
export function localUrl(url?: string | null, origin = '') {
  if (!url) return ''
  const path = url.replace(/^https?:\/\/[^/]+(?=\/(api|media)\/)/, '')
  return /^\/(api|media)\//.test(path) ? origin + path : path
}

/** "https://api.printy.ke/api/" and "https://api.printy.ke" name the same backend. */
export function originOf(apiBaseUrl?: string) {
  return (apiBaseUrl || '').trim().replace(/\/+$/, '').replace(/\/api$/, '')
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

/** Finds the calculator product a listed product belongs to: "Business Cards Premium 400gsm" -> business_card. */
export function matchProduct<T extends { key: string; available?: boolean }>(products: T[], wanted?: unknown): T | undefined {
  const plain = (value: unknown) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const text = plain(wanted)
  return products.find(p => p.available !== false && !!text && text.includes(plain(p.key)))
}

/** A declined offer can leave the request "responded", and a withdrawn request can be listed as "pending": show how it ended. */
export function quoteStatus(q: any): { status: string; label: string } {
  if (['rejected', 'declined'].includes(q?.latest_response?.status)) return { status: 'rejected', label: 'Declined' }
  const ended = [q?.status, q?.raw_status].find(s => ['cancelled', 'rejected', 'declined'].includes(s))
  if (ended) return ended === 'cancelled' ? { status: 'cancelled', label: 'Withdrawn' } : { status: 'rejected', label: 'Declined' }
  return { status: q?.status, label: q?.status_label }
}

/** Handover codes: letters and digits only, 4 to 12 of them, as printy_api checks them. */
export function handoverCode(raw?: unknown) {
  return String(raw ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
}

/** A code to write on the parcel. Letters and digits that look alike (0/O, 1/I/L) are left out. */
export function makeHandoverCode() {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const code = Array.from(crypto.getRandomValues(new Uint32Array(6)), n => letters[n % letters.length]).join('')
  return `${code.slice(0, 3)}-${code.slice(3)}`
}

/** Today, Yesterday, or the date: the separators between days in a chat. */
export function dayLabel(value: string, now = new Date()) {
  const key = (d: Date) => d.toLocaleDateString('en-CA')
  const day = new Date(value)
  if (key(day) === key(now)) return 'Today'
  if (key(day) === key(new Date(now.getTime() - 864e5))) return 'Yesterday'
  return day.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** True when a message names this person: "@Amina" or "@Amina Otieno". */
export function mentions(body: string, name?: string | null) {
  const first = String(name || '').trim().split(/\s+/)[0]
  if (!first) return false
  return new RegExp(`(^|[^\\p{L}\\p{N}])@${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(body)
}

export function initials(name?: string | null) {
  return String(name || '?').trim().split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase()
}

/**
 * The stage badge of a buyer's job, from the same seven stages the progress bar shows.
 * The backend's own label lags behind it: "Artwork check" while the job is in production.
 */
export function jobStage(job: any): { status: string; label: string } {
  if (['cancelled', 'disputed'].includes(job?.current_stage_key)) return { status: job.current_stage_key, label: job.current_stage }
  const stages: any[] = job?.ticket?.stages || []
  if (stages.length && stages.every(s => s.state === 'done')) return { status: 'completed', label: 'Completed' }
  if (job?.handover_code) return { status: 'dispatched', label: 'On its way' }
  const now = stages.find(s => s.state === 'current')
  return now ? { status: now.key, label: now.label } : { status: job?.current_stage_key, label: job?.current_stage }
}

/** The printer has finished and the manager still has to approve the work. */
export const waitsForCheck = (assignment: any): boolean =>
  assignment?.status === 'finishing' && assignment.printer_action?.stage_key === 'quality_check' && assignment.printer_action.action === 'none'

/** The printer's badge. The assignment stays "Ready" until the client has the parcel, so dispatch comes from the job. */
export function printerStage(assignment: any): { status: string; label?: string } {
  if (assignment?.managed_job_status === 'delivered') return { status: 'dispatched', label: 'Dispatched' }
  if (waitsForCheck(assignment)) return { status: 'qc', label: 'Quality check' }
  return { status: assignment?.status, label: assignment?.production_stage_label }
}
