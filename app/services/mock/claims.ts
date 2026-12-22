// Anonymous quote requests and email-verified claiming. Pure functions only: no store, no Vue, no I/O.
//
// Model (prototype): a visitor configures a job, gives a name and email, and gets a single-use link.
// The request stays a PENDING record until the link is redeemed. Only then is it submitted as a normal quote
// request and attached to a buyer account. A pending record is never a quote and is never shown to managers.
//
// Honest scope: no email is sent by this prototype and tokens are plain values kept in the browser. Production
// must send the link by email, store only a hash of each token, and enforce single use and expiry on the server.
// See docs/audit/public-access-and-signin-wall.md §7 for the production requirements.
import type { Dataset, PendingQuoteRequest, VerificationToken } from '~/types/domain'

export const VERIFICATION_TTL_MS = 30 * 60 * 1000

export interface BuyerIdentity { name: string; email: string; phone: string }
export type IdentityResult = { ok: true; value: BuyerIdentity } | { ok: false; reason: string }

export function normaliseEmail(value: string): string {
  return value.trim().toLowerCase()
}

/** Name and email are required. Phone is optional, is never proof of identity, and is never used to claim a request. */
export function validateIdentity(input: { name: string; email: string; phone?: string }): IdentityResult {
  const name = input.name.trim()
  const email = normaliseEmail(input.email)
  const phone = (input.phone ?? '').trim()
  if (name.length < 2) return { ok: false, reason: 'Enter your name (at least two characters).' }
  if (name.length > 80) return { ok: false, reason: 'Name must be 80 characters or fewer.' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, reason: 'Enter a valid email address. We send your verification link there.' }
  if (phone && !/^\+254\s?7\d{2}\s?\d{3}\s?\d{3}$/.test(phone)) return { ok: false, reason: 'Enter a Kenyan mobile number such as +254 7XX XXX XXX, or leave it blank.' }
  return { ok: true, value: { name, email, phone } }
}

/** The buyer account that already owns this email, if any. Lookup is case-insensitive. */
export function findBuyerAccountByEmail(data: Dataset, email: string): string | null {
  const wanted = normaliseEmail(email)
  return data.users.find(user => user.role === 'buyer' && normaliseEmail(user.email) === wanted)?.id ?? null
}

export function createPendingRequest(
  data: Dataset,
  args: { id: string; input: PendingQuoteRequest['input']; identity: BuyerIdentity; createdAt: string },
): PendingQuoteRequest {
  const record: PendingQuoteRequest = {
    id: args.id,
    createdAt: args.createdAt,
    status: 'awaiting_verification',
    email: normaliseEmail(args.identity.email),
    name: args.identity.name,
    phone: args.identity.phone,
    input: args.input,
  }
  data.pendingQuoteRequests = [record, ...(data.pendingQuoteRequests ?? [])]
  return record
}

export function findPendingRequest(data: Dataset, pendingId: string): PendingQuoteRequest | undefined {
  return (data.pendingQuoteRequests ?? []).find(item => item.id === pendingId)
}

/** Issues a fresh link for a pending request and revokes every earlier link for it. */
export function issueVerificationToken(
  data: Dataset,
  args: { pendingId: string; token: string; now: number },
): VerificationToken {
  const pending = findPendingRequest(data, args.pendingId)
  if (!pending || pending.status !== 'awaiting_verification') throw new Error('No pending request awaits verification.')
  const revokedAt = new Date(args.now).toISOString()
  for (const link of data.verificationTokens ?? []) {
    if (link.pendingId === args.pendingId && !link.usedAt && !link.revokedAt) link.revokedAt = revokedAt
  }
  const record: VerificationToken = {
    token: args.token,
    pendingId: args.pendingId,
    email: pending.email,
    issuedAt: revokedAt,
    expiresAt: new Date(args.now + VERIFICATION_TTL_MS).toISOString(),
    usedAt: null,
    revokedAt: null,
  }
  data.verificationTokens = [record, ...(data.verificationTokens ?? [])]
  return record
}

export type RedeemResult =
  | { ok: true; pendingId: string; email: string }
  | { ok: false; reason: 'unknown' | 'used' | 'superseded' | 'expired'; pendingId?: string }

/** Redeems a link. Only a valid, unused, unrevoked, unexpired link succeeds, and it succeeds once. */
export function redeemVerificationToken(data: Dataset, token: string, now: number): RedeemResult {
  const link = (data.verificationTokens ?? []).find(item => item.token === token)
  if (!link) return { ok: false, reason: 'unknown' }
  if (link.usedAt) return { ok: false, reason: 'used', pendingId: link.pendingId }
  if (link.revokedAt) return { ok: false, reason: 'superseded', pendingId: link.pendingId }
  if (now > Date.parse(link.expiresAt)) return { ok: false, reason: 'expired', pendingId: link.pendingId }
  link.usedAt = new Date(now).toISOString()
  return { ok: true, pendingId: link.pendingId, email: link.email }
}

export function completePendingRequest(data: Dataset, pendingId: string, jobId: string): void {
  const pending = findPendingRequest(data, pendingId)
  if (pending) { pending.status = 'claimed'; pending.claimedJobId = jobId }
}

export function verificationFailureMessage(reason: 'unknown' | 'used' | 'superseded' | 'expired'): string {
  switch (reason) {
    case 'expired': return 'This verification link has expired. Send a new link to continue. Your request is still saved.'
    case 'used': return 'This link has already been used. Sign in to see your request.'
    case 'superseded': return 'A newer link was sent for this request. Use the most recent email.'
    default: return 'This link is not valid. Check the address or send a new link from your saved request.'
  }
}
