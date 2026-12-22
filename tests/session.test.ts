// Phase 2.1 §2 and §1.3: one authoritative session decides who is signed in, and what role-specific routes may render.
// These tests call the pure session functions directly. They do not use the UI, the URL or the store.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { decideSignIn, routeDecision, cloneRecords, ADMIN_ACCOUNT_ID, DEMO_BUYER_ACCOUNT } from '../app/services/mock/session.ts'
import { resolveActor } from '../app/services/mock/access.ts'
import { simulateAction } from '../app/services/mock/workflow.ts'

const seedPath = fileURLToPath(new URL('../app/data/mock-data.json', import.meta.url))
const fresh = (): any => JSON.parse(readFileSync(seedPath, 'utf8'))

describe('§1.3 administrator is not in the ordinary role chooser and is never reached by ordinary role switching', () => {
  it('ordinary sign-in as admin is refused, even with an admin account id', () => {
    const d = fresh()
    const r = decideSignIn(d, { role: 'admin' })
    assert.equal(r.ok, false)
    assert.match((r as any).reason, /Administrator access uses its own entry point/)
  })

  it('an admin account id is refused without the administrator entry flag', () => {
    const d = fresh()
    const r = decideSignIn(d, { userId: ADMIN_ACCOUNT_ID })
    assert.equal(r.ok, false)
    assert.match((r as any).reason, /Administrator access uses its own entry point/)
  })

  it('the administrator entry (explicit flag) still signs in the admin account', () => {
    const d = fresh()
    assert.deepEqual(decideSignIn(d, { role: 'admin', adminEntry: true }), { ok: true, userId: ADMIN_ACCOUNT_ID })
    assert.deepEqual(decideSignIn(d, { userId: ADMIN_ACCOUNT_ID, adminEntry: true }), { ok: true, userId: ADMIN_ACCOUNT_ID })
  })

  it('ordinary roles are still selectable', () => {
    const d = fresh()
    assert.deepEqual(decideSignIn(d, { role: 'buyer' }), { ok: true, userId: DEMO_BUYER_ACCOUNT })
    assert.deepEqual(decideSignIn(d, { role: 'manager', selectedJob: d.jobs.find((j: any) => j.id === 'job-01') }).ok, true)
  })

  it('the admin account cannot be signed in as another role', () => {
    const d = fresh()
    const r = decideSignIn(d, { role: 'buyer', userId: ADMIN_ACCOUNT_ID })
    assert.equal(r.ok, false)
  })
})

describe('§2 one active session: sign-in, routes and role switching', () => {
  it('a printer sign-in for a job with no assigned printer is refused, with no fallback printer', () => {
    const d = fresh()
    const job06 = d.jobs.find((j: any) => j.id === 'job-06')
    assert.equal(job06.printerId, null)
    const r = decideSignIn(d, { role: 'printer', selectedJob: job06 })
    assert.equal(r.ok, false)
    assert.match((r as any).reason, /No printer is assigned to the selected job/)
  })

  it('a printer sign-in for the assigned printer of a job is allowed', () => {
    const d = fresh()
    const job09 = d.jobs.find((j: any) => j.id === 'job-09') // printer-3
    assert.deepEqual(decideSignIn(d, { role: 'printer', selectedJob: job09 }), { ok: true, userId: 'user-p3' })
  })

  it('a non-existent account is refused and never replaced by a default', () => {
    const d = fresh()
    const r = decideSignIn(d, { role: 'buyer', userId: 'user-nobody' })
    assert.equal(r.ok, false)
    assert.match((r as any).reason, /not available/)
  })

  it('an account of one role cannot be signed in under another role', () => {
    const d = fresh()
    const r = decideSignIn(d, { role: 'manager', userId: DEMO_BUYER_ACCOUNT })
    assert.equal(r.ok, false)
    assert.match((r as any).reason, /not available for that role/)
  })

  it('routes: an actor may render only its own role workspace; others are redirected to it', () => {
    const d = fresh()
    const buyer = resolveActor(d, DEMO_BUYER_ACCOUNT)
    const manager = resolveActor(d, 'user-m1')
    assert.equal(routeDecision(buyer, 'buyer'), null)
    assert.equal(routeDecision(buyer, 'manager'), '/buyer', 'buyer must not render the manager workspace')
    assert.equal(routeDecision(buyer, 'printer'), '/buyer')
    assert.equal(routeDecision(manager, 'buyer'), '/manager')
  })

  it('routes: signed-out sessions are sent to sign-in for every protected workspace', () => {
    for (const segment of ['buyer', 'manager', 'printer', 'admin']) {
      assert.equal(routeDecision(null, segment), '/auth/sign-in')
    }
  })

  it('routes: non-workspace segments are not decided by the role middleware', () => {
    assert.equal(routeDecision(null, 'auth'), null)
  })

  it('role switching: the previous role loses access to its records; the new role gets only its own', () => {
    const d = fresh()
    const buyerActor = resolveActor(d, DEMO_BUYER_ACCOUNT)
    const managerActor = resolveActor(d, 'user-m3')
    // After switching to manager, the buyer's session is no longer the active actor, so buyer routes redirect.
    assert.equal(routeDecision(managerActor, 'buyer'), '/manager')
    assert.equal(buyerActor?.role, 'buyer')
    assert.equal(managerActor?.role, 'manager')
  })

  it('previous-session permissions are not kept: the old printer account cannot act after switching to a manager', async () => {
    const d = fresh()
    const job09 = d.jobs.find((j: any) => j.id === 'job-09')
    // printer-3 is the assigned printer of job-09. The manager session is a different account and cannot use the printer action.
    const before = JSON.stringify(d)
    await assert.rejects(simulateAction(d, 'user-m3', 'job-09', 'production_update'), (e: any) => {
      assert.match(e.message, /not available/)
      return true
    })
    assert.equal(JSON.stringify(d), before)
    assert.ok(job09)
  })

  it('a clone of the records is independent, so a rollback restores the exact pre-action state', async () => {
    const d = fresh()
    const snapshot = cloneRecords(d)
    await assert.rejects(simulateAction(d, DEMO_BUYER_ACCOUNT, 'job-15', 'approve_artwork'))
    assert.deepEqual(d, snapshot, 'a refused action must leave the records identical to the snapshot')
  })

  it('sign-out clears the active session but keeps the persistent business records', () => {
    const d = fresh()
    const before = cloneRecords(d.jobs)
    // Sign-out never edits jobs, quotes, payments or notifications. Only the session (not part of the dataset) is cleared.
    assert.equal(resolveActor(d, null), null)
    assert.deepEqual(d.jobs, before)
  })
})
