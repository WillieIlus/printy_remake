/**
 * Maps links emitted by the live Django backend — and older printy.ke URLs —
 * onto this app's current route scheme.
 *
 * Why this exists: `printy_api` still builds notification, email and SMS deep
 * links with the previous `/app/*` dashboard scheme (see
 * `printy_api/jobs/action_resolver.py`, `jobs/attention.py`,
 * `jobs/quote_next_step.py`, `api/frontend_links.py`) and public links such as
 * `/track/<code>` (`jobs/job_codes.py`). This Nuxt app uses `/buyer`,
 * `/manager`, `/printer`, `/admin` and `/track`, so those paths are normalised
 * before the router resolves them.
 *
 * It is a pure function (unit tested) and is invoked at the top of the global
 * auth middleware. That covers both in-app notification clicks and hard loads
 * from email/SMS, where App Platform serves the SPA shell from `200.html`.
 *
 * Unknown legacy paths are deliberately left alone when no safe destination
 * exists (for example the OTP client portal `/client/<token>`); callers then
 * render the normal not-found state rather than being sent to a wrong screen.
 */

const ROLE_SEGMENTS = ['buyer', 'manager', 'printer', 'admin'] as const

interface SplitPath {
  path: string
  params: URLSearchParams
}

function splitFullPath(fullPath: string): SplitPath {
  const [rawPath = '/', rawQuery = ''] = fullPath.split('?')
  const path = rawPath.replace(/\/+$/, '') || '/'
  return { path, params: new URLSearchParams(rawQuery) }
}

/** First capture group of a matched regex; the patterns guarantee it exists. */
function group(match: RegExpMatchArray, index = 1): string {
  return match[index] ?? ''
}

function build(path: string, params?: URLSearchParams): string {
  const query = params?.toString()
  return query ? `${path}?${query}` : path
}

/** Set a query param only when the original link did not already provide it. */
function fillParams(params: URLSearchParams, values: Record<string, string>): void {
  for (const [key, value] of Object.entries(values)) {
    if (!params.has(key)) params.set(key, value)
  }
}

/**
 * Return the current-app path a legacy/backend URL should redirect to, or
 * `null` when the path is already a current route (or has no safe mapping).
 */
export function legacyRoute(fullPath?: string | null): string | null {
  if (!fullPath || !fullPath.startsWith('/')) return null

  const { path: p, params } = splitFullPath(fullPath)
  let m: RegExpMatchArray | null

  // --- Public tracking links: /track/<CODE> -> /track?code=<CODE> ----------
  if ((m = p.match(/^\/track\/([^/]+)$/))) {
    params.set('code', decodeURIComponent(group(m)))
    return build('/track', params)
  }

  // --- Top-level marketing / auth renames ----------------------------------
  if (p === '/quote') return build('/calculator', params)
  // Exact /products only: /products/*.jpg are real static assets in /public.
  if (p === '/products') return build('/calculator', params)
  if (p === '/sign-in') return build('/auth/sign-in', params)
  if (p === '/sign-up' || p === '/register') return build('/auth/register/buyer', params)
  if (p === '/join') return build('/auth/role-selection', params)
  if ((m = p.match(/^\/join\/(?:manager|partner)$/))) return build('/auth/register/manager', params)
  if ((m = p.match(/^\/join\/(?:printer|production|shop)$/))) return build('/auth/register/printer', params)
  if ((m = p.match(/^\/join\/(?:buyer|client)$/))) return build('/auth/register/buyer', params)
  if (p === '/notifications') return build('/buyer/notifications', params)

  // --- Even older /dashboard/* links (normalised by the API, but in old mail)
  if ((m = p.match(/^\/dashboard\/client\/(?:requests|quotes)\/\d+\/quote\/\d+$/))) {
    params.set('tab', 'quote')
    return build('/buyer/quote-request', params)
  }
  if ((m = p.match(/^\/dashboard\/client\/(?:requests|quotes)\/\d+$/))) {
    return build('/buyer/quote-request', params)
  }
  if ((m = p.match(/^\/dashboard\/client\/jobs\/(\d+)$/))) {
    return build(`/buyer/jobs/${m[1]}`, params)
  }
  if (p.startsWith('/dashboard/client')) return build('/buyer', params)
  if (p.startsWith('/dashboard/partner')) return build('/manager', params)
  if (p.startsWith('/dashboard/production') || p.startsWith('/dashboard/printshop') || p.startsWith('/dashboard/shop')) {
    return build('/printer', params)
  }
  if (p.startsWith('/dashboard/admin')) return build('/admin', params)

  // --- Backend /app/* dashboard deep links ----------------------------------

  // The OTP client portal (/client/<token>, /app/client-invite) is a separate
  // flow that this app does not implement yet. Do not guess a destination.
  if (p === '/app/client-invite' || p.startsWith('/app/client-invite/')) return null

  // Buyer "orders" carry ?type=request for a quote request and otherwise a job.
  // Quote-request links use the backend's `JT-<id>` fallback shape so the
  // ticket endpoint resolves the request even before a ManagedJob exists.
  if ((m = p.match(/^\/app\/buyer\/orders\/(\d+)$/))) {
    return build(
      params.get('type') === 'request' ? `/buyer/jobs/JT-${m[1]}` : `/buyer/jobs/${m[1]}`,
      params,
    )
  }
  if ((m = p.match(/^\/app\/buyer\/jobs\/(\d+)$/))) return build(`/buyer/jobs/${m[1]}`, params)
  if ((m = p.match(/^\/app\/buyer\/(?:requests|quotes)\/(\d+)$/))) {
    return build(`/buyer/jobs/JT-${m[1]}`, params)
  }
  if (p === '/app/buyer') {
    if (params.get('tab') === 'quote') return build('/buyer/quote-request', params)
    return build('/buyer', params)
  }

  // Manager quote requests open in the pricing workspace.
  if ((m = p.match(/^\/app\/manager\/quotes\/(\d+)$/))) {
    const quoteId = group(m)
    fillParams(params, { request: quoteId })
    return build(`/manager/pricing/${quoteId}`, params)
  }
  if ((m = p.match(/^\/app\/manager\/jobs\/(\d+)$/))) return build(`/manager/jobs/${m[1]}`, params)
  if (p === '/app/manager') {
    const job = params.get('job')
    const quoteRequest = params.get('quote_request')
    if (job) return build(`/manager/jobs/${job}`, params)
    if (quoteRequest) {
      fillParams(params, { request: quoteRequest })
      return build(`/manager/pricing/${quoteRequest}`, params)
    }
    return build('/manager', params)
  }

  // Printer assignment links.
  if ((m = p.match(/^\/app\/printer\/jobs\/(\d+)$/))) return build(`/printer/jobs/${m[1]}`, params)
  if (p === '/app/printer/rates' || p === '/app/printer/shop') return build('/printer/shop', params)

  // Generic role pass-through: /app/<role>/<rest> -> /<role>/<rest> for the
  // four current workspaces (messages, clients, earnings, admin tickets, ...).
  if ((m = p.match(/^\/app\/(buyer|manager|printer|admin)(?:\/(.*))?$/))) {
    const role = m[1] as (typeof ROLE_SEGMENTS)[number]
    const rest = m[2] ? `/${m[2]}` : ''
    return build(`/${role}${rest}`, params)
  }

  // Any other /app/* legacy surface lands on the home page rather than a 404.
  if (p.startsWith('/app/')) return build('/', params)

  return null
}
