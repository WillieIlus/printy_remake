// Single source of the active demo session: sign-in decisions, route decisions and rollback copies.
//
// Everything here is pure (no store, no router, no `~` alias) so that the tests can call it directly under
// `node --experimental-strip-types`. The Pinia store (stores/prototype.ts) and the route middleware
// (middleware/role.global.ts) delegate to these functions; they do not decide roles themselves.
//
// Honest scope: this is a demonstration session. There is no password, no server session and no token. The
// backend must authenticate the request and authorise every object (see docs/audit/phase-2-role-privacy.md §10).
import type { Dataset, Job, Role } from '~/types/domain'
import { resolveActor, type Actor } from './access.ts'

export const ROLES: readonly Role[] = ['buyer', 'manager', 'printer', 'admin']
export const ADMIN_ACCOUNT_ID = 'user-admin'
export const DEMO_BUYER_ACCOUNT = 'buyer-2'

export type SignInResult = { ok: true; userId: string } | { ok: false; reason: string }

export interface SignInRequest {
  /** The role the caller asks for. Optional: when only a userId is given, the account decides the role. */
  role?: Role
  /** The demo account to sign in as. When omitted, a default account for the role is used (never a silent fallback). */
  userId?: string | null
  /** Admin can only be entered through the dedicated administrator entry, which sets this flag. */
  adminEntry?: boolean
  /** The job the demonstration is currently showing. Used only to pick a default account that belongs to that job. */
  selectedJob?: Job
}

const refuse = (reason: string): SignInResult => ({ ok: false, reason })

/** Default account that belongs to the selected job, or undefined when the job has no owner for that role. */
function defaultAccountFor(data: Dataset, role: Role, job: Job | undefined): string | undefined {
  if (role === 'buyer') return job?.buyerId || DEMO_BUYER_ACCOUNT
  if (role === 'admin') return ADMIN_ACCOUNT_ID
  if (!job) return undefined
  if (role === 'manager') return data.managers.find(item => item.id === job.managerId)?.userId
  if (role === 'printer') {
    // A job with no assigned printer has no printer owner. There is no fallback printer: the caller must choose one.
    if (!job.printerId) return undefined
    const account = `user-p${job.printerId.replace('printer-', '')}`
    return resolveActor(data, account)?.role === 'printer' ? account : undefined
  }
  return undefined
}

/** Decides whether a sign-in may start. Pure: returns the account to store, or the reason it is refused. */
export function decideSignIn(data: Dataset, request: SignInRequest): SignInResult {
  const { role, adminEntry = false, selectedJob } = request
  if (role && !ROLES.includes(role)) return refuse('This demo account is not available for that role.')
  if (role === 'admin' && !adminEntry) return refuse('Administrator access uses its own entry point.')
  const userId = request.userId || (role ? defaultAccountFor(data, role, selectedJob) : undefined)
  if (!userId) {
    return refuse(role === 'printer'
      ? 'Choose a printer account. No printer is assigned to the selected job.'
      : 'Choose a demo account to sign in.')
  }
  const actor = resolveActor(data, userId)
  if (!actor) return refuse('This demo account is not available.')
  if (role && actor.role !== role) return refuse('This demo account is not available for that role.')
  // The account decides the role. An admin account can only start through the administrator entry.
  if (actor.role === 'admin' && !adminEntry) return refuse('Administrator access uses its own entry point.')
  return { ok: true, userId }
}

/** Where a route segment should send this session. Null means the route may render. */
export function routeDecision(actor: Actor | null, segment: string): string | null {
  if (!ROLES.includes(segment as Role)) return null
  if (!actor) return '/auth/sign-in'
  if (actor.role !== segment) return `/${actor.role}`
  return null
}

/** Deep copy of the persisted records, used to roll back a refused or failed action. */
export function cloneRecords<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}
