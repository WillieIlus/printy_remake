// Store-level tests for anonymous quote requests and email-verified claiming (real Pinia store, prototype only).
// Run with: yarn test:store-claims. Requires the harness in tests/harness (see store-session.test.ts).
import { describe, it, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createPinia, setActivePinia } from 'pinia'

const memory = new Map<string, string>()
;(globalThis as any).localStorage = {
  getItem: (k: string) => (memory.has(k) ? memory.get(k)! : null),
  setItem: (k: string, v: string) => { memory.set(k, String(v)) },
  removeItem: (k: string) => { memory.delete(k) },
}
;(globalThis as any).useRuntimeConfig = () => ({})
;(globalThis as any).window = { dispatchEvent: () => true }
;(globalThis as any).Event = class { type: string; constructor(type: string) { this.type = type } }

const { usePrototypeStore } = await import('../app/stores/prototype.ts')

beforeEach(() => { memory.clear(); setActivePinia(createPinia()) })

function quoteInput(store: any) {
  return {
    productId: store.data.products[0].id,
    quantity: 50,
    managerId: store.data.managers[0].id,
    deliveryLocation: 'Westlands, Nairobi',
    notes: '',
    specifications: {},
  } as any
}
const identity = { name: 'Wanjiru Kamau', email: 'wanjiru.kamau@example.com', phone: '+254 712 345 678' }

describe('anonymous quote request: save, verify, claim', () => {
  it('saves a pending request without a session and creates no job', () => {
    const store = usePrototypeStore()
    store.signOut() // the seeded store starts signed in; this test is about the anonymous path
    const jobsBefore = store.data.jobs.length
    const started = store.startPublicQuoteRequest(quoteInput(store), identity)
    assert.ok(started, store.error)
    assert.equal(store.currentUserId, null, 'an anonymous save must not sign anyone in')
    assert.equal(store.data.jobs.length, jobsBefore, 'a pending request is not a job or a quote')
    assert.equal(store.data.pendingQuoteRequests?.[0].status, 'awaiting_verification')
  })

  it('claims with the verified link once, signs the buyer in and creates one job', () => {
    const store = usePrototypeStore()
    const started = store.startPublicQuoteRequest(quoteInput(store), identity)!
    const outcome = store.claimVerifiedRequest(started.token)
    assert.equal(outcome.ok, true)
    assert.ok(store.currentUserId, 'a verified claim should sign the buyer in')
    assert.equal(store.data.pendingQuoteRequests?.[0].status, 'claimed')
    const jobs = store.data.jobs.length
    const again = store.claimVerifiedRequest(started.token)
    assert.equal(again.ok, false)
    assert.equal(store.data.jobs.length, jobs, 'a reused link must not create a second job')
  })

  it('reuses an existing buyer account for the same email (case-insensitive) instead of duplicating it', () => {
    const store = usePrototypeStore()
    const buyersBefore = store.data.users.filter(u => u.role === 'buyer').length
    const existing = store.data.users.find(u => u.role === 'buyer')!
    const started = store.startPublicQuoteRequest(quoteInput(store), { ...identity, email: existing.email.toUpperCase() })!
    const outcome = store.claimVerifiedRequest(started.token)
    assert.equal(outcome.ok, true)
    assert.equal(store.currentUserId, existing.id)
    assert.equal(store.data.users.filter(u => u.role === 'buyer').length, buyersBefore)
  })

  it('an expired link is refused, changes nothing, and the request stays claimable after a new link', () => {
    const store = usePrototypeStore()
    const started = store.startPublicQuoteRequest(quoteInput(store), identity)!
    const link = store.data.verificationTokens!.find(t => t.token === started.token)!
    link.expiresAt = new Date(Date.now() - 1000).toISOString()
    const jobs = store.data.jobs.length
    const expired = store.claimVerifiedRequest(started.token)
    assert.deepEqual([expired.ok, (expired as any).reason], [false, 'expired'])
    assert.equal(store.data.jobs.length, jobs)
    assert.equal(store.data.pendingQuoteRequests?.[0].status, 'awaiting_verification')
    const fresh = store.resendVerificationLink(started.pendingId ?? store.data.pendingQuoteRequests![0].id)!
    assert.equal(store.claimVerifiedRequest(fresh.token).ok, true)
  })

  it('an earlier link stops working once a new link is sent', () => {
    const store = usePrototypeStore()
    const first = store.startPublicQuoteRequest(quoteInput(store), identity)!
    store.resendVerificationLink(first.pendingId)
    const old = store.claimVerifiedRequest(first.token)
    assert.deepEqual([old.ok, (old as any).reason], [false, 'superseded'])
  })

  it('rejects a phone-only or malformed identity before any record is written', () => {
    const store = usePrototypeStore()
    const before = JSON.stringify(store.data)
    const result = store.startPublicQuoteRequest(quoteInput(store), { name: 'Wanjiru', email: 'no-at-sign', phone: '+254 712 345 678' })
    assert.equal(result, null)
    assert.equal(JSON.stringify(store.data), before)
  })
})
