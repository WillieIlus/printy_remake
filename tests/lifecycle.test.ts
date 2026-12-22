// Service-level lifecycle integrity tests.
// Drives the real workflow service (simulateAction) against the real seed data.
// No browser, no UI. Run with: yarn test:lifecycle
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { simulateAction } from '../app/services/mock/workflow.ts'

const seedPath = fileURLToPath(new URL('../app/data/mock-data.json', import.meta.url))
const fresh = (): any => JSON.parse(readFileSync(seedPath, 'utf8'))
const job = (d: any, id: string) => d.jobs.find((j: any) => j.id === id)
const payment = (d: any, id: string) => d.payments.find((p: any) => p.jobId === id)
const artwork = (d: any, id: string) => d.artwork.filter((a: any) => a.jobId === id).sort((a: any, b: any) => b.version - a.version)
const delivery = (d: any, id: string) => d.deliveries.find((x: any) => x.jobId === id)
const timelineCount = (d: any, id: string, title: string) => job(d, id).timeline.filter((e: any) => e.title === title).length
const VALID_PHONE = '+254 712 345 678'

type Outcome = { ok: boolean; message: string }
// The helper names the account that owns the job for the given role, as the signed-in session would.
function accountFor(d: any, role: string, jobId: string): string | null {
  const j = d.jobs.find((x: any) => x.id === jobId)
  if (role === 'admin') return 'user-admin'
  if (!j) return null
  if (role === 'buyer') return j.buyerId
  if (role === 'manager') return `user-m${String(j.managerId).replace('manager-', '')}`
  // A printer account must be the job's assigned printer. A job without a printer has no implied printer account:
  // a test that needs a non-owner printer must name one explicitly (see UNASSIGNED_PRINTER_ACCOUNT). No fallback.
  if (role === 'printer') {
    if (!j.printerId) throw new Error(`fixture: ${jobId} has no assigned printer; name the printer account explicitly`)
    return `user-p${String(j.printerId).replace('printer-', '')}`
  }
  return null
}
// printer-1 (user-p1) is a real printer that is not assigned to job-06; it is named explicitly where a test needs it.
const UNASSIGNED_PRINTER_ACCOUNT = 'user-p1'
async function act(d: any, role: string, jobId: string, action: string, payload?: any, account?: string): Promise<Outcome> {
  try {
    return { ok: true, message: await simulateAction(d, account ?? accountFor(d, role, jobId), jobId, action, payload) }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) }
  }
}
// Accepted action: must succeed.
async function accept(d: any, role: string, jobId: string, action: string, payload?: any) {
  const r = await act(d, role, jobId, action, payload)
  assert.equal(r.ok, true, `expected "${action}" by ${role} on ${jobId} to be accepted, got: ${r.message}`)
  return r.message
}
// Rejected action: must fail with a useful message AND leave the dataset byte-for-byte unchanged.
async function reject(d: any, role: string, jobId: string, action: string, reason: RegExp, payload?: any, account?: string) {
  const before = JSON.stringify(d)
  const r = await act(d, role, jobId, action, payload, account)
  assert.equal(r.ok, false, `expected "${action}" by ${role} on ${jobId} to be rejected, but it was accepted: ${r.message}`)
  assert.match(r.message, reason, `rejection message for "${action}" was not the expected reason: ${r.message}`)
  assert.equal(JSON.stringify(d), before, `rejected "${action}" changed the state`)
  return r.message
}

describe('F-01 Delivery cannot complete without a dispatch', () => {
  it('rejects receipt confirmation on a job that has passed QC but was never dispatched (job-15)', async () => {
    const d = fresh()
    assert.equal(job(d, 'job-15').stage, 'Delivery')
    await reject(d, 'buyer', 'job-15', 'confirm_receipt', /only be confirmed after dispatch/)
  })
  it('rejects failed-handover recording before dispatch (job-15)', async () => {
    const d = fresh()
    await reject(d, 'manager', 'job-15', 'record_delivery_failure', /dispatched delivery must be active/)
  })
  it('rejects fail_delivery before dispatch, and from the buyer role (job-15)', async () => {
    const d = fresh()
    // Rule: a failed handover is recorded by the manager, and only for an active dispatch.
    // Lifecycle condition: job-15 is at Delivery/passed, never dispatched. The manager is refused by that condition.
    await reject(d, 'manager', 'job-15', 'fail_delivery', /dispatched delivery must be active/)
    // Wrong role: the buyer owns job-15, so ownership passes and the role allowlist refuses the action first.
    // Correct reason: authorisation (exact wording), not the delivery condition. Records are unchanged (reject checks this).
    await reject(d, 'buyer', 'job-15', 'fail_delivery', /^That action is not available for your account\.$/)
  })
  it('rejects rescheduling when no failed dispatch exists (job-15)', async () => {
    const d = fresh()
    await reject(d, 'manager', 'job-15', 'reschedule_delivery', /No failed delivery is awaiting rescheduling/)
  })
  it('rejects dispatch by the buyer role', async () => {
    const d = fresh()
    // Rule: only the manager dispatches. Job-15 is at Delivery/passed with a passed inspection, so the lifecycle would
    // allow the manager's dispatch. The buyer is refused by role (exact authorisation wording), and nothing changes.
    await reject(d, 'buyer', 'job-15', 'dispatch_delivery', /^That action is not available for your account\.$/)
    // The same record accepts the manager's dispatch, so the refusal above was about the role, not the state.
    await accept(d, 'manager', 'job-15', 'dispatch_delivery')
    assert.equal(job(d, 'job-15').detailState, 'dispatched')
  })
})

describe('F-01 Dispatch requires a passed quality check', () => {
  it('rejects dispatch before production or quality approval (job-10, Production)', async () => {
    const d = fresh()
    await reject(d, 'manager', 'job-10', 'dispatch_delivery', /Dispatch is only available/)
  })
  it('rejects dispatch while a quality failure is open (job-14)', async () => {
    const d = fresh()
    await reject(d, 'manager', 'job-14', 'dispatch_delivery', /Dispatch is only available/)
  })
  it('rejects approving QC on a job whose inspection already failed (job-14)', async () => {
    const d = fresh()
    await reject(d, 'manager', 'job-14', 'quality_pass', /approval is blocked after a failure/)
  })
  it('rejects a second failed-inspection record on an already-failed job (job-14)', async () => {
    const d = fresh()
    await reject(d, 'manager', 'job-14', 'quality_fail', /only available at inspection/)
  })
})

describe('F-01 Happy path and repeated delivery actions', () => {
  it('passed QC → dispatch → receipt is accepted; repeats are rejected without duplicate records', async () => {
    const d = fresh()
    await accept(d, 'manager', 'job-15', 'dispatch_delivery')
    assert.equal(job(d, 'job-15').detailState, 'dispatched')
    assert.ok(delivery(d, 'job-15').dispatchAt, 'dispatch timestamp recorded')
    await accept(d, 'buyer', 'job-15', 'confirm_receipt')
    assert.equal(job(d, 'job-15').detailState, 'completed')
    assert.equal(job(d, 'job-15').status, 'Delivered · order complete')
    assert.equal(delivery(d, 'job-15').receiptConfirmed, true)
    assert.equal(timelineCount(d, 'job-15', 'Receipt confirmed'), 1)
    await reject(d, 'buyer', 'job-15', 'confirm_receipt', /already complete/)
    await reject(d, 'manager', 'job-15', 'dispatch_delivery', /Dispatch is only available/)
    assert.equal(timelineCount(d, 'job-15', 'Receipt confirmed'), 1, 'no duplicate completion event')
  })

  it('failed handover → reschedule keeps dispatch history; receipt only after the rescheduled handover (job-16)', async () => {
    const d = fresh()
    const originalDispatch = delivery(d, 'job-16').dispatchAt
    await accept(d, 'manager', 'job-16', 'record_delivery_failure')
    assert.equal(job(d, 'job-16').detailState, 'delivery_failed')
    assert.equal(delivery(d, 'job-16').state, 'delivery_failed')
    assert.equal(delivery(d, 'job-16').dispatchAt, originalDispatch, 'dispatch history kept after failure')
    await reject(d, 'buyer', 'job-16', 'confirm_receipt', /only be confirmed after dispatch/)
    await accept(d, 'manager', 'job-16', 'reschedule_delivery')
    assert.equal(job(d, 'job-16').detailState, 'dispatched')
    assert.equal(delivery(d, 'job-16').dispatchAt, originalDispatch, 'dispatch history kept after reschedule')
    await accept(d, 'buyer', 'job-16', 'confirm_receipt')
    assert.equal(job(d, 'job-16').detailState, 'completed')
  })

  it('a rescheduled delivery from the fixture (job-17) can complete through the valid flow', async () => {
    const d = fresh()
    await accept(d, 'manager', 'job-17', 'reschedule_delivery')
    await accept(d, 'buyer', 'job-17', 'confirm_receipt')
    assert.equal(job(d, 'job-17').detailState, 'completed')
  })

  it('buyers cannot record a failed handover (job-16)', async () => {
    const d = fresh()
    // Rule: only the manager records a failed handover. The buyer owns job-16, so the role allowlist refuses first.
    await reject(d, 'buyer', 'job-16', 'record_delivery_failure', /^That action is not available for your account\.$/)
  })
})

describe('F-03 Payment: confirmed payments are durable', () => {
  it('a legacy job with a confirmed payment but Payment stage cannot be re-initiated, failed, timed out, or re-confirmed', async () => {
    const d = fresh()
    job(d, 'job-08').stage = 'Payment' // reproduces the original fixture contradiction
    await reject(d, 'buyer', 'job-08', 'initiate_payment', /already confirmed/, { phone: VALID_PHONE })
    await reject(d, 'admin', 'job-08', 'fail_payment', /confirmed payment cannot be marked/)
    await reject(d, 'admin', 'job-08', 'timeout_payment', /awaiting payment request can time out|Only the demo admin/)
    await reject(d, 'admin', 'job-08', 'confirm_payment', /already confirmed/)
    assert.equal(payment(d, 'job-08').state, 'confirmed')
  })

  it('production is blocked on a job whose payment has not been confirmed (job-06, pending)', async () => {
    const d = fresh()
    await reject(d, 'manager', 'job-06', 'assign_printer', /Printer assignment is not available now|payment is confirmed/)
    assert.equal(payment(d, 'job-06').state, 'pending')
  })

  it('initiate → fail → retry → confirm keeps every attempt and ends confirmed (job-07)', async () => {
    const d = fresh()
    assert.equal(payment(d, 'job-07').state, 'failed')
    const priorAttempts = payment(d, 'job-07').attempts.length
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })
    assert.equal(payment(d, 'job-07').state, 'pending')
    await reject(d, 'buyer', 'job-07', 'initiate_payment', /awaiting confirmation or review/, { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'fail_payment')
    assert.equal(payment(d, 'job-07').state, 'failed')
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'confirm_payment')
    const p = payment(d, 'job-07')
    assert.equal(p.state, 'confirmed')
    assert.equal(p.attempts.length, priorAttempts + 2, 'each retry is a new attempt')
    // seeded failed attempt, the failed retry, then the confirmed retry: history is kept in order
    assert.deepEqual(p.attempts.map((a: any) => a.state), ['failed', 'failed', 'confirmed'])
    assert.equal(job(d, 'job-07').stage, 'Production')
  })

  it('duplicate confirmation is rejected and creates no second payment event (job-07 after confirm)', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'confirm_payment')
    const reference = payment(d, 'job-07').reference
    const attempts = payment(d, 'job-07').attempts.length
    await reject(d, 'admin', 'job-07', 'confirm_payment', /already confirmed/)
    assert.equal(payment(d, 'job-07').reference, reference)
    assert.equal(payment(d, 'job-07').attempts.length, attempts)
    assert.equal(timelineCount(d, 'job-07', 'Payment confirmed'), 1)
  })

  it('a confirmed payment cannot be failed or timed out, even while the job is still at Payment', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'confirm_payment')
    job(d, 'job-07').stage = 'Payment'
    await reject(d, 'admin', 'job-07', 'fail_payment', /confirmed payment cannot be marked/)
    await reject(d, 'admin', 'job-07', 'timeout_payment', /awaiting payment request can time out/)
    assert.equal(payment(d, 'job-07').state, 'confirmed')
  })

  it('a timed-out payment can be resolved by confirmation, then cannot be restarted', async () => {
    const d = fresh()
    await accept(d, 'admin', 'job-06', 'timeout_payment')
    assert.equal(payment(d, 'job-06').state, 'timed_out')
    await accept(d, 'admin', 'job-06', 'confirm_payment')
    assert.equal(payment(d, 'job-06').state, 'confirmed')
    assert.equal(payment(d, 'job-06').attempts.at(-1).state, 'confirmed')
    job(d, 'job-06').stage = 'Payment'
    await reject(d, 'buyer', 'job-06', 'initiate_payment', /already confirmed/, { phone: VALID_PHONE })
  })

  it('an invalid phone is rejected without touching the stored payment', async () => {
    const d = fresh()
    await reject(d, 'buyer', 'job-07', 'initiate_payment', /valid Kenyan mobile number/, { phone: '0700 000' })
    assert.equal(payment(d, 'job-07').payerPhone, undefined)
  })

  it('production after confirmation proceeds through assignment and acceptance (job-07)', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'confirm_payment')
    await accept(d, 'manager', 'job-07', 'assign_printer')
    await reject(d, 'manager', 'job-07', 'assign_printer', /already assigned/)
    await accept(d, 'printer', 'job-07', 'accept_assignment')
    assert.equal(job(d, 'job-07').detailState, 'accepted')
  })

  it('the seed job with confirmed payment (job-08, corrected to Production) is ready for assignment', async () => {
    const d = fresh()
    assert.equal(job(d, 'job-08').stage, 'Production')
    await accept(d, 'manager', 'job-08', 'assign_printer')
    assert.equal(job(d, 'job-08').detailState, 'assigned')
  })
})

describe('Production transitions require accepted assignment and confirmed payment', () => {
  it('progress cannot be recorded on an assignment the printer has not accepted (job-08 after assignment)', async () => {
    const d = fresh()
    await accept(d, 'manager', 'job-08', 'assign_printer')
    await reject(d, 'printer', 'job-08', 'production_update', /Accept the production assignment/)
    await accept(d, 'printer', 'job-08', 'accept_assignment')
    await accept(d, 'printer', 'job-08', 'production_update')
    assert.equal(job(d, 'job-08').detailState, 'printing')
  })
  it('a declined assignment cannot receive progress updates (job-12)', async () => {
    const d = fresh()
    await reject(d, 'printer', 'job-12', 'production_update', /Accept the production assignment/)
  })
})

describe('F-02 Artwork: approval respects outstanding corrections and the current version (job-05)', () => {
  it('rejects approval while corrections are outstanding (v1 changes requested)', async () => {
    const d = fresh()
    await reject(d, 'manager', 'job-05', 'approve_artwork', /Corrections are still outstanding/, { artworkVersion: 1 })
    await reject(d, 'manager', 'job-05', 'approve_artwork', /Corrections are still outstanding/)
    assert.equal(artwork(d, 'job-05')[0].reviewState, 'changes_requested')
  })

  it('rejects a second correction request while corrections are already outstanding', async () => {
    const d = fresh()
    await reject(d, 'manager', 'job-05', 'request_artwork_changes', /awaiting review/, { artworkVersion: 1 })
  })

  it('rejects unsupported file types and leaves the version history unchanged', async () => {
    const d = fresh()
    await reject(d, 'buyer', 'job-05', 'upload_artwork', /Choose a PDF, AI, EPS, PNG or JPG/, { fileName: 'banner.exe' })
    assert.equal(artwork(d, 'job-05').length, 1)
  })

  it('a corrected upload creates v2 with the selected file name and keeps v1 as history', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-05', 'upload_artwork', { fileName: 'banner-v2.pdf' })
    const versions = artwork(d, 'job-05')
    assert.equal(versions.length, 2)
    assert.equal(versions[0].version, 2)
    assert.equal(versions[0].fileName, 'banner-v2.pdf', 'selected file name preserved')
    assert.equal(versions[0].reviewState, 'under_review')
    assert.equal(versions[1].version, 1)
    assert.equal(versions[1].reviewState, 'changes_requested', 'v1 history preserved')
    assert.equal(job(d, 'job-05').detailState, 'under_review')
  })

  it('a second upload while v2 is under review is rejected', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-05', 'upload_artwork', { fileName: 'banner-v2.pdf' })
    await reject(d, 'buyer', 'job-05', 'upload_artwork', /already awaiting manager review/, { fileName: 'banner-v3.pdf' })
    assert.equal(artwork(d, 'job-05').length, 2)
  })

  it('approval of an outdated version is rejected once v2 exists', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-05', 'upload_artwork', { fileName: 'banner-v2.pdf' })
    await reject(d, 'manager', 'job-05', 'approve_artwork', /out of date/, { artworkVersion: 1 })
    assert.equal(artwork(d, 'job-05')[0].reviewState, 'under_review', 'newer version not approved silently')
  })

  it('approves the current version only; approval does not confirm payment', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-05', 'upload_artwork', { fileName: 'banner-v2.pdf' })
    await accept(d, 'manager', 'job-05', 'approve_artwork', { artworkVersion: 2 })
    const versions = artwork(d, 'job-05')
    assert.equal(versions[0].reviewState, 'approved')
    assert.equal(versions[1].reviewState, 'changes_requested')
    assert.equal(job(d, 'job-05').stage, 'Payment')
    assert.equal(payment(d, 'job-05').state, 'not_started', 'artwork approval is not payment')
  })

  it('repeated approval and a correction after approval are both rejected', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-05', 'upload_artwork', { fileName: 'banner-v2.pdf' })
    await accept(d, 'manager', 'job-05', 'approve_artwork', { artworkVersion: 2 })
    // Expectation updated in Phase 2.1: after approval the job is past the Artwork stage, so the stage refusal names that.
    await reject(d, 'manager', 'job-05', 'approve_artwork', /^Artwork approval is not open for this job yet\. It opens after the quotation is accepted and artwork is submitted\.$/, { artworkVersion: 2 })
    await reject(d, 'manager', 'job-05', 'request_artwork_changes', /Artwork is not awaiting manager review/, { artworkVersion: 2 })
    assert.equal(timelineCount(d, 'job-05', 'Artwork approved'), 1)
  })

  it('payment cannot start until the current artwork version is approved', async () => {
    const d = fresh()
    await reject(d, 'buyer', 'job-05', 'initiate_payment', /Payment is only available after artwork approval|must approve/, { phone: VALID_PHONE })
  })

  it('fixture job-04 (approved artwork but "under review" job status) cannot be approved again', async () => {
    const d = fresh()
    await reject(d, 'manager', 'job-04', 'approve_artwork', /not awaiting review/, { artworkVersion: 1 })
  })
})

describe('Quotation revision cannot reset an active payment', () => {
  it('rejects revision when a confirmed payment exists for a quote-stage job (synthetic setup, job-02)', async () => {
    const d = fresh()
    assert.equal(job(d, 'job-02').stage, 'Quote')
    // Synthetic inconsistent record used only to prove the guard; no seed data is changed.
    d.payments.push({ id: 'pay-job-02', jobId: 'job-02', buyerId: job(d, 'job-02').buyerId, amount: 1, method: 'M-Pesa (simulated)', state: 'confirmed', reference: 'DEMO-1', createdAt: new Date().toISOString(), attempts: [] })
    // Expectation updated in Phase 2.1: a confirmed payment now has its own exact reason (the old wording was generic).
    await reject(d, 'manager', 'job-02', 'revise_quote', /^A payment is already confirmed for this job, so the quotation cannot be revised\.$/, { total: 500 })
    assert.equal(payment(d, 'job-02').state, 'confirmed')
  })
})

// ---------------------------------------------------------------------------
// Phase 1.1: payment state, attempt history and seed consistency.
// Attempt outcome trail: the recorded outcomes of one attempt, oldest first.
// Legacy attempts without an explicit trail are read as a single outcome.
const trail = (attempt: any): string[] => (attempt.outcomes ?? [{ state: attempt.state, at: attempt.at }]).map((o: any) => o.state)
const attemptStates = (d: any, id: string): string[] => payment(d, id).attempts.map((a: any) => a.state)
// Reading the (possibly stale) stored object after a JSON round-trip, as a page reload does.
const reload = (d: any): any => JSON.parse(JSON.stringify(d))
const ANCHOR = Date.parse('2026-12-19T23:59:59Z') // session date; no ordinary completed-job event may be later

describe('Phase 1.1 Payment state: confirmation clears the pending job state', () => {
  it('confirming a pending payment moves the job to Production with a non-pending detail state (job-06)', async () => {
    const d = fresh()
    await accept(d, 'admin', 'job-06', 'confirm_payment')
    assert.equal(payment(d, 'job-06').state, 'confirmed')
    assert.equal(job(d, 'job-06').stage, 'Production')
    assert.notEqual(job(d, 'job-06').detailState, 'pending', 'a confirmed payment must not leave the job pending')
    assert.equal(job(d, 'job-06').detailState, 'not_started')
  })

  it('after confirmation a printer cannot record progress before accepting an assignment (job-06)', async () => {
    const d = fresh()
    await accept(d, 'admin', 'job-06', 'confirm_payment')
    // Rule: only the printer assigned to a job may act on it. Job-06 has no assigned printer, so a named printer that
    // is not on the job is refused by ownership (canActOnJob), with that exact reason. Records are unchanged.
    await reject(d, 'printer', 'job-06', 'production_update', /^This job is not available to your account\.$/, undefined, UNASSIGNED_PRINTER_ACCOUNT)
  })

  it('reloading keeps the confirmed payment, the job state and the attempt history (job-06)', async () => {
    const d = fresh()
    await accept(d, 'admin', 'job-06', 'confirm_payment')
    const r = reload(d)
    assert.equal(payment(r, 'job-06').state, 'confirmed')
    assert.equal(job(r, 'job-06').stage, 'Production')
    assert.equal(job(r, 'job-06').detailState, 'not_started')
    assert.equal(payment(r, 'job-06').attempts.at(-1).state, 'confirmed')
  })

  it('a confirmed payment cannot regress to pending by a new request, and repeat confirmation adds no event (job-06)', async () => {
    const d = fresh()
    await accept(d, 'admin', 'job-06', 'confirm_payment')
    await reject(d, 'buyer', 'job-06', 'initiate_payment', /already confirmed/, { phone: VALID_PHONE })
    await reject(d, 'admin', 'job-06', 'confirm_payment', /already confirmed/)
    assert.equal(payment(d, 'job-06').state, 'confirmed')
    assert.equal(job(d, 'job-06').detailState, 'not_started')
    assert.equal(timelineCount(d, 'job-06', 'Payment confirmed'), 1)
  })
})

describe('Phase 1.1 Attempt history is append-only (sequences 1–5)', () => {
  it('sequence 1: timeout, failure, success keeps all three outcomes and the timeout after later attempts (job-07)', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })            // attempt 2
    await accept(d, 'admin', 'job-07', 'timeout_payment')                                      // attempt 2 timed out
    // The existing rule: no new attempt while an outcome is unresolved. Recorded, not changed.
    await reject(d, 'buyer', 'job-07', 'initiate_payment', /awaiting confirmation or review/, { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'fail_payment')                                          // late verified failure of attempt 2
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })            // attempt 3
    await accept(d, 'admin', 'job-07', 'fail_payment')                                          // attempt 3 failed
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })            // attempt 4
    await accept(d, 'admin', 'job-07', 'confirm_payment')                                       // attempt 4 confirmed
    assert.equal(payment(d, 'job-07').state, 'confirmed')
    assert.deepEqual(trail(payment(d, 'job-07').attempts[1]), ['awaiting confirmation', 'timed_out', 'failed'], 'the timeout must survive the later failure')
    assert.deepEqual(attemptStates(d, 'job-07'), ['failed', 'failed', 'failed', 'confirmed'])
    assert.equal(new Set(payment(d, 'job-07').attempts.map((a: any) => a.attempt)).size, 4, 'attempt numbers are unique')
  })

  it('sequence 2: failure, retry, success keeps the failed attempt and confirms the retry (job-07)', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'fail_payment')
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'confirm_payment')
    const a = payment(d, 'job-07').attempts
    assert.deepEqual(a.slice(-2).map((x: any) => x.state), ['failed', 'confirmed'])
    assert.deepEqual(trail(a[a.length - 2]), ['awaiting confirmation', 'failed'])
    assert.equal(payment(d, 'job-07').state, 'confirmed')
  })

  it('sequence 3: timeout, retry, failure is reachable only after the timeout is resolved; outcomes stay distinct (job-07)', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'timeout_payment')
    await reject(d, 'buyer', 'job-07', 'initiate_payment', /awaiting confirmation or review/, { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'fail_payment')
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'fail_payment')
    assert.equal(payment(d, 'job-07').state, 'failed')
    assert.deepEqual(trail(payment(d, 'job-07').attempts[1]), ['awaiting confirmation', 'timed_out', 'failed'])
    assert.deepEqual(trail(payment(d, 'job-07').attempts[2]), ['awaiting confirmation', 'failed'])
  })

  it('sequence 4: duplicate confirmation creates no attempt, no event and does not change the outcome (job-07)', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'confirm_payment')
    const before = JSON.stringify(payment(d, 'job-07').attempts)
    await reject(d, 'admin', 'job-07', 'confirm_payment', /already confirmed/)
    await reject(d, 'admin', 'job-07', 'fail_payment', /confirmed payment cannot be marked/)
    await reject(d, 'admin', 'job-07', 'timeout_payment', /awaiting payment request can time out/)
    assert.equal(JSON.stringify(payment(d, 'job-07').attempts), before)
    assert.equal(timelineCount(d, 'job-07', 'Payment confirmed'), 1)
  })

  it('sequence 5: a completed attempt is not changed by later attempts or their outcomes (job-07)', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })   // attempt 2
    await accept(d, 'admin', 'job-07', 'fail_payment')                              // attempt 2 completed
    const completed = JSON.stringify(payment(d, 'job-07').attempts[1])
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })   // attempt 3
    await accept(d, 'admin', 'job-07', 'confirm_payment')                           // acts on attempt 3 only
    assert.equal(JSON.stringify(payment(d, 'job-07').attempts[1]), completed, 'attempt 2 must not change')
    assert.deepEqual(attemptStates(d, 'job-07'), ['failed', 'failed', 'confirmed'])
  })

  it('a confirmed attempt stays confirmed across a reload and cannot be re-opened (job-07)', async () => {
    const d = fresh()
    await accept(d, 'buyer', 'job-07', 'initiate_payment', { phone: VALID_PHONE })
    await accept(d, 'admin', 'job-07', 'confirm_payment')
    const r = reload(d)
    assert.equal(payment(r, 'job-07').attempts.at(-1).state, 'confirmed')
    await reject(r, 'admin', 'job-07', 'fail_payment', /confirmed payment cannot be marked/)
  })
})

describe('Phase 1.1 Seed reconciliation and chronology', () => {
  it('every confirmed payment has at least one attempt whose final outcome is confirmed', () => {
    const d = fresh()
    for (const p of d.payments.filter((x: any) => x.state === 'confirmed')) {
      assert.ok(p.attempts.length >= 1, `${p.id} (${p.jobId}) is confirmed but has no attempt record`)
      assert.equal(p.attempts.at(-1).state, 'confirmed', `${p.id} last attempt is not confirmed`)
    }
  })

  it('job-08 timeline records the payment confirmation, once, at the payment record time, before any later event', () => {
    const d = fresh()
    const events = job(d, 'job-08').timeline.filter((e: any) => e.title === 'Payment confirmed')
    assert.equal(events.length, 1, 'exactly one payment-confirmed event')
    assert.equal(events[0].at, payment(d, 'job-08').createdAt, 'confirmation is not earlier than the payment it confirms')
    assert.equal(events[0].stage, 'Production')
    assert.equal(events[0].actor, 'Printy demo callback')
    assert.doesNotMatch(events[0].description, /DEMO-|KES|\d{3,}/, 'buyer-facing wording exposes no reference or amount')
  })

  it('job-15 is at Delivery with a passed quality check, not yet dispatched', () => {
    const d = fresh()
    assert.equal(d.qualityChecks.find((q: any) => q.jobId === 'job-15').result, 'passed')
    assert.equal(job(d, 'job-15').stage, 'Delivery')
    assert.equal(job(d, 'job-15').detailState, 'passed')
    assert.equal(delivery(d, 'job-15'), undefined, 'no delivery record before dispatch')
  })

  // Known seed gap, not fixed in Phase 1.1: these dates are a block of future-dated records with no evidence
  // for their true values (see docs/audit/phase1-evidence/verification/run-4). Reported as TODO, not passed.
  it('job-15 quality pass is not dated after the audit date', { todo: 'job-15 post-payment chain (artwork 2026-12-25, payment 2026-12-29, production 2026-12-31 and 2027-01-01, QC 2027-01-01) is future-dated; true dates unknown' }, () => {
    const d = fresh()
    assert.ok(Date.parse(d.qualityChecks.find((q: any) => q.jobId === 'job-15').at) <= ANCHOR)
  })

  it('job-08 timeline has no event dated after the audit date', { todo: 'job-08 "Ready for payment" (2026-12-25) is future-dated; true date unknown' }, () => {
    const d = fresh()
    for (const e of job(d, 'job-08').timeline) assert.ok(Date.parse(e.at) <= ANCHOR, `job-08 event "${e.title}" is future-dated (${e.at})`)
  })
})
