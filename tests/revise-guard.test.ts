// Phase 2.1 §1.1: quote revision is blocked while a payment is pending, timed out or confirmed, and is NOT blocked by a
// payment that was conclusively failed or never requested. Every rejected revision must leave the records unchanged.
//
// Reasoning (documented in docs/audit/phase-2.1-closure.md): revise_quote is only available at the Quote stage. A
// payment record normally appears only after artwork approval (Payment stage), so the Quote-stage payment fixtures
// below are defensive: they prove the guard holds if a payment record ever exists before the stage advances.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { simulateAction } from '../app/services/mock/workflow.ts'

const seedPath = fileURLToPath(new URL('../app/data/mock-data.json', import.meta.url))
const fresh = (): any => JSON.parse(readFileSync(seedPath, 'utf8'))
const JOB = 'job-01' // Quote stage, manager-3 (user-m3), quote-01 with an internal shop.
const MANAGER = 'user-m3'
const VALID_PHONE = '+254 712 345 678'

function withPayment(d: any, state: string, amount = 5000) {
  d.payments.unshift({
    id: `pay-${JOB}`, jobId: JOB, buyerId: d.jobs.find((j: any) => j.id === JOB).buyerId, amount, method: 'M-Pesa (simulated)',
    state, reference: state === 'confirmed' ? 'DEMO-TEST' : null, createdAt: '2026-12-20T09:00:00Z',
    attempts: state === 'not_started' ? [] : [{ attempt: 1, state, at: '2026-12-20T09:00:00Z' }],
  })
  return d
}
const snapshot = (d: any) => JSON.stringify(d)
const revise = (d: any, total = 6400) => simulateAction(d, MANAGER, JOB, 'revise_quote', { total })

describe('§1.1 revise_quote is blocked while a payment is pending, timed out or confirmed', () => {
  for (const [state, reason] of [
    ['pending', /awaiting confirmation or review, so the quotation cannot be revised/],
    ['timed_out', /awaiting confirmation or review, so the quotation cannot be revised/],
    ['confirmed', /already confirmed for this job, so the quotation cannot be revised/],
  ] as const) {
    it(`payment ${state}: revision is refused for the right reason and nothing changes`, async () => {
      const d = withPayment(fresh(), state)
      const before = snapshot(d)
      await assert.rejects(revise(d), (error: any) => {
        assert.match(error.message, reason)
        assert.equal(error.name, 'DomainError', 'refusal must be a domain error, not an internal error')
        return true
      })
      assert.equal(snapshot(d), before, `a refused revision (${state}) changed quotes, jobs, payments or history`)
    })
  }

  // A conclusively unpaid payment (never requested, or failed) does not block revision. The existing revision logic
  // resets the payment to not_started with the new amount, so the buyer pays the current total, not the old one.
  for (const state of ['not_started', 'failed'] as const) {
    it(`payment ${state}: revision is allowed, and the payment is reset to not_started at the new total`, async () => {
      const d = withPayment(fresh(), state, 5000)
      const quoteBefore = d.quotes.find((q: any) => q.jobId === JOB).revision
      await simulateAction(d, MANAGER, JOB, 'revise_quote', { total: 6400 })
      assert.equal(d.quotes.find((q: any) => q.jobId === JOB).revision, quoteBefore + 1, 'the quote was not revised')
      assert.equal(d.payments.find((p: any) => p.jobId === JOB).amount, 6400, 'the payment kept a stale amount')
      assert.equal(d.payments.find((p: any) => p.jobId === JOB).state, 'not_started', 'a revised quote needs a fresh payment')
    })
  }

  it('no payment record: a plain revision succeeds (existing behaviour)', async () => {
    const d = fresh()
    await simulateAction(d, MANAGER, JOB, 'revise_quote', { total: 6400 })
    assert.equal(d.quotes.find((q: any) => q.jobId === JOB).total, 6400)
  })

  it('a refused revision is not partly applied: quote history and revision number are unchanged', async () => {
    const d = withPayment(fresh(), 'pending')
    const quote = d.quotes.find((q: any) => q.jobId === JOB)
    const revision = quote.revision, historyLength = quote.history.length, total = quote.total
    await assert.rejects(revise(d))
    assert.equal(quote.revision, revision)
    assert.equal(quote.history.length, historyLength)
    assert.equal(quote.total, total)
  })

  it('a failed payment does not block the buyer from retrying the payment (Payment stage)', async () => {
    // job-07 is at the Payment stage with a failed attempt; retry must stay open, and the attempt history is kept.
    const d = fresh()
    const payment = d.payments.find((p: any) => p.jobId === 'job-07')
    assert.equal(payment.state, 'failed')
    const attempts = payment.attempts.length
    await simulateAction(d, d.jobs.find((j: any) => j.id === 'job-07').buyerId, 'job-07', 'initiate_payment', { phone: VALID_PHONE })
    assert.equal(payment.state, 'pending')
    assert.equal(payment.attempts.length, attempts + 1, 'the retry must append an attempt, not replace the history')
  })
})
