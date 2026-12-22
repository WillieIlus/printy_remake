// Pure rules for anonymous quote requests and email-verified claiming. Run with: yarn test:claims
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  validateIdentity, normaliseEmail, findBuyerAccountByEmail, createPendingRequest,
  issueVerificationToken, redeemVerificationToken, completePendingRequest, VERIFICATION_TTL_MS,
} from '../app/services/mock/claims.ts'
import type { Dataset } from '../app/types/domain.ts'

const NOW = Date.parse('2026-12-19T10:00:00.000Z')
const identity = { name: 'Amina Wanjiru', email: '  Amina@Example.com ', phone: '' }
const input = { productId: 'p1', quantity: 100 } as any

function freshData(): Dataset {
  return { users: [], buyers: [], products: [], quoteRequests: [], jobs: [] } as unknown as Dataset
}

function pendingWithLink(data: Dataset, token = 'tok-1', now = NOW) {
  const checked = validateIdentity(identity)
  assert.equal(checked.ok, true)
  const pending = createPendingRequest(data, { id: 'pend-1', input, identity: checked.ok ? checked.value : identity as any, createdAt: new Date(now).toISOString() })
  issueVerificationToken(data, { pendingId: pending.id, token, now })
  return pending
}

describe('identity validation', () => {
  it('accepts a name and email and trims and lowercases the email', () => {
    const result = validateIdentity(identity)
    assert.equal(result.ok, true)
    if (result.ok) assert.equal(result.value.email, 'amina@example.com')
  })
  it('rejects a short name, a bad email and a malformed phone', () => {
    assert.equal(validateIdentity({ name: 'A', email: 'a@b.co' }).ok, false)
    assert.equal(validateIdentity({ name: 'Amina', email: 'not-an-email' }).ok, false)
    assert.equal(validateIdentity({ name: 'Amina', email: 'a@b.co', phone: '12345' }).ok, false)
  })
  it('treats a phone as optional contact detail, never as identity', () => {
    const result = validateIdentity({ name: 'Amina', email: 'a@b.co', phone: '+254 712 345 678' })
    assert.equal(result.ok, true)
    if (result.ok) assert.equal(result.value.phone, '+254 712 345 678')
  })
  it('normalises emails for comparison', () => {
    assert.equal(normaliseEmail(' X@Y.Z '), 'x@y.z')
  })
})

describe('duplicate-email handling', () => {
  it('finds an existing buyer by case-insensitive email', () => {
    const data = freshData()
    data.users.push({ id: 'buyer-1', name: 'Amina', email: 'AMINA@example.com', role: 'buyer', status: 'active' } as any)
    assert.equal(findBuyerAccountByEmail(data, 'amina@example.com'), 'buyer-1')
  })
  it('does not match a manager or admin with the same email', () => {
    const data = freshData()
    data.users.push({ id: 'mgr-1', name: 'Shop', email: 'shop@example.com', role: 'manager', status: 'active' } as any)
    assert.equal(findBuyerAccountByEmail(data, 'shop@example.com'), null)
  })
})

describe('single-use, expiring verification tokens', () => {
  it('redeems a fresh token once and then reports it used', () => {
    const data = freshData()
    const pending = pendingWithLink(data)
    const first = redeemVerificationToken(data, 'tok-1', NOW + 1000)
    assert.equal(first.ok, true)
    if (first.ok) assert.equal(first.email, 'amina@example.com')
    const second = redeemVerificationToken(data, 'tok-1', NOW + 2000)
    assert.deepEqual(second, { ok: false, reason: 'used', pendingId: pending.id })
  })
  it('rejects an expired token and reports the pending request', () => {
    const data = freshData()
    const pending = pendingWithLink(data)
    const late = redeemVerificationToken(data, 'tok-1', NOW + VERIFICATION_TTL_MS + 1)
    assert.deepEqual(late, { ok: false, reason: 'expired', pendingId: pending.id })
  })
  it('accepts a token exactly at its expiry boundary', () => {
    const data = freshData()
    pendingWithLink(data)
    assert.equal(redeemVerificationToken(data, 'tok-1', NOW + VERIFICATION_TTL_MS).ok, true)
  })
  it('revokes earlier links when a new link is issued', () => {
    const data = freshData()
    const pending = pendingWithLink(data, 'tok-old')
    issueVerificationToken(data, { pendingId: pending.id, token: 'tok-new', now: NOW + 60_000 })
    const old = redeemVerificationToken(data, 'tok-old', NOW + 61_000)
    assert.deepEqual(old, { ok: false, reason: 'superseded', pendingId: pending.id })
    assert.equal(redeemVerificationToken(data, 'tok-new', NOW + 62_000).ok, true)
  })
  it('reports unknown tokens and never accepts an empty token', () => {
    const data = freshData()
    pendingWithLink(data)
    assert.deepEqual(redeemVerificationToken(data, 'nope', NOW), { ok: false, reason: 'unknown' })
    assert.deepEqual(redeemVerificationToken(data, '', NOW), { ok: false, reason: 'unknown' })
  })
  it('a request ID alone grants no claim: the link is the only key', () => {
    const data = freshData()
    pendingWithLink(data)
    assert.equal(redeemVerificationToken(data, 'pend-1', NOW).ok, false)
  })
  it('marks the pending request claimed only through completePendingRequest', () => {
    const data = freshData()
    const pending = pendingWithLink(data)
    completePendingRequest(data, pending.id, 'job-9')
    assert.equal(data.pendingQuoteRequests?.[0].status, 'claimed')
    assert.equal(data.pendingQuoteRequests?.[0].claimedJobId, 'job-9')
  })
})
