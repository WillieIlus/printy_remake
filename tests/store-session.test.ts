// Phase 2.1 §2: exercises the real Pinia store (app/stores/prototype.ts) for sign-out, role switching and rollback.
// The "~/" alias, browser localStorage and import.meta.client are supplied by tests/harness (store-loader.mjs).
// Requires `pinia` from node_modules.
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
// persist() announces the save on window; Node has no window, so a minimal event target stands in for it.
;(globalThis as any).window = { dispatchEvent: () => true }
;(globalThis as any).Event = class { type: string; constructor(type: string) { this.type = type } }

const { usePrototypeStore } = await import('../app/stores/prototype.ts')

beforeEach(() => { memory.clear(); setActivePinia(createPinia()) })

describe('§2 store: sign-out and role switching use one session and keep business records', () => {
  it('sign-out clears the active account and transient state, and keeps every business record', () => {
    const store = usePrototypeStore()
    store.setRole('buyer', 'buyer-2')
    store.toast = 'transient'
    const jobsBefore = JSON.stringify(store.data.jobs)
    const paymentsBefore = JSON.stringify(store.data.payments)
    store.signOut()
    assert.equal(store.currentUserId, null)
    assert.equal(store.role, null, 'signed out must not expose a role')
    assert.equal(store.toast, 'You have signed out of this demo session.')
    assert.equal(JSON.stringify(store.data.jobs), jobsBefore, 'sign-out changed jobs')
    assert.equal(JSON.stringify(store.data.payments), paymentsBefore, 'sign-out changed payments')
    const saved = JSON.parse(memory.get('printy-prototype-state-v1')!)
    assert.equal(saved.currentUserId, null, 'the persisted session must be cleared too')
    assert.equal(JSON.stringify(saved.data.jobs), jobsBefore, 'the persisted records must be kept')
  })

  it('role switching replaces the session: the previous role no longer sees its jobs, and grants nothing new', () => {
    const store = usePrototypeStore()
    store.setRole('buyer', 'buyer-2')
    const buyerJobs = store.visibleJobs.map((job: any) => job.id)
    assert.ok(buyerJobs.length > 0, 'buyer-2 should see at least one job')
    assert.equal(store.setRole('manager', 'user-m1'), true)
    assert.equal(store.role, 'manager')
    const managerJobs = store.visibleJobs.map((job: any) => job.id)
    assert.ok(managerJobs.every((id: string) => !buyerJobs.includes(id) || store.visibleJobs.some((j: any) => j.id === id && j.managerId === 'manager-1')))
    assert.ok(store.visibleJobs.every((job: any) => job.managerId === 'manager-1'), 'manager-1 session must see only manager-1 jobs')
  })

  it('a failed role switch keeps the existing session (no half-switched state)', () => {
    const store = usePrototypeStore()
    store.setRole('buyer', 'buyer-2')
    // A refused role switch: a buyer account requested as a manager is not an available account for that role.
    assert.equal(store.setRole('manager', 'buyer-2', {}), false)
    assert.equal(store.currentUserId, 'buyer-2', 'a refused switch must not replace the active session')
    assert.match(store.error, /not available for that role/)
  })

  it('the ordinary role switcher cannot elevate to admin; the administrator entry can', () => {
    const store = usePrototypeStore()
    store.setRole('buyer', 'buyer-2')
    assert.equal(store.setRole('admin' as any, 'user-admin'), false)
    assert.equal(store.currentUserId, 'buyer-2')
    assert.equal(store.signInAdministrator(), true)
    assert.equal(store.role, 'admin')
  })

  it('a refused action restores the exact pre-action records (rollback)', async () => {
    const store = usePrototypeStore()
    store.setRole('buyer', 'buyer-2')
    const before = JSON.stringify(store.data)
    await store.runAction('job-15', 'approve_artwork')
    assert.equal(JSON.stringify(store.data), before, 'a refused action must not change any record')
    assert.ok(store.error || store.toast, 'the user must see why it was refused')
  })

  it('an unexpected failure shows only a generic message and rolls back (no raw detail for the user)', async () => {
    const store = usePrototypeStore()
    store.setRole('buyer', 'buyer-2')
    // job-02 is buyer-2's job at Quote. Removing the quotes collection makes accept_quote throw a real internal
    // TypeError (not a domain refusal), which is the path that must hide the raw detail and roll back.
    const savedQuotes = store.data.quotes
    const originalError = console.error
    const logged: unknown[] = []
    console.error = (...args: unknown[]) => { logged.push(args) }
    ;(store.data as any).quotes = undefined
    // The store takes its rollback copy at the start of the action. That copy is the state the store restores to.
    const startOfAction = JSON.stringify(store.data)
    try {
      await store.runAction('job-02', 'accept_quote')
      // Compare before the test puts quotes back, so the comparison is on the state the store left behind.
      assert.equal(store.error, 'That action could not be completed. Nothing was changed. Try again, or contact your Printy manager.')
      assert.doesNotMatch(store.error, /undefined|TypeError|Cannot read|reading/i, 'raw implementation detail must not reach the user')
      assert.equal(logged.length, 1, 'the raw error must be kept for development diagnostics')
      assert.match(String((logged[0] as any[])[1]), /TypeError/, 'the development log must carry the raw error type')
      assert.equal(JSON.stringify(store.data), startOfAction, 'records must be restored to the start-of-action state')
    } finally {
      console.error = originalError
      ;(store.data as any).quotes = savedQuotes
    }
  })
})
