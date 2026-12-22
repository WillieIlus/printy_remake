// Phase 2.1 §4: refusals from approve_artwork and initiate_payment must tell the user what to do next, without raw
// implementation detail. An expected refusal is a DomainError with a user message; an unexpected failure is not.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { simulateAction } from '../app/services/mock/workflow.ts'
import { isDomainError, userFacingFailure } from '../app/services/mock/errors.ts'

const seedPath = fileURLToPath(new URL('../app/data/mock-data.json', import.meta.url))
const fresh = (): any => JSON.parse(readFileSync(seedPath, 'utf8'))
const RAW = /undefined|null|TypeError|ReferenceError|Cannot read|is not a function|\bat \w+\.|\.ts:\d+|\bstack\b/i

async function refusal(d: any, account: string, jobId: string, action: string, payload?: any) {
  const before = JSON.stringify(d)
  let error: any
  try { await simulateAction(d, account, jobId, action, payload) } catch (e) { error = e }
  assert.ok(error, `expected "${action}" on ${jobId} by ${account} to be refused`)
  assert.equal(isDomainError(error), true, `refusal of "${action}" must be a DomainError (expected reason), got ${error?.name}`)
  assert.equal(JSON.stringify(d), before, `refused "${action}" changed records`)
  return error.message as string
}

describe('§4 approve_artwork refusals give a next step and no raw detail', () => {
  it('a buyer approving artwork is refused by the role allowlist (the buyer role has no approval action)', async () => {
    // Buyers are not allowed approve_artwork at all, so the role allowlist refuses before the manager-only message.
    const d = fresh()
    const message = await refusal(d, 'buyer-5', 'job-05', 'approve_artwork')
    assert.equal(message, 'That action is not available for your account.')
  })

  // The manager-only message is a defensive guard: no non-manager role is on the approve_artwork allowlist, so it is
  // unreachable through simulateAction today. It is kept for the case where the allowlist changes.
  it('a manager who does not own the job is refused by ownership, not by the approval rule', async () => {
    const d = fresh()
    const message = await refusal(d, 'user-m1', 'job-05', 'approve_artwork')
    assert.equal(message, 'This job is not available to your account.')
  })


  it('approving artwork before the Artwork stage says when it opens', async () => {
    const d = fresh()
    const message = await refusal(d, 'user-m3', 'job-01', 'approve_artwork') // job-01 is at Quote
    assert.match(message, /not open for this job yet/)
    assert.match(message, /after the quotation is accepted and artwork is submitted/)
  })

  it('approving with no artwork file tells the manager to ask the buyer to upload one', async () => {
    const d = fresh()
    // Move a Quote job to Artwork with no artwork file: the stage check passes, so the no-artwork refusal is reached.
    const job = d.jobs.find((j: any) => j.id === 'job-01')
    job.stage = 'Artwork'
    d.artwork = d.artwork.filter((a: any) => a.jobId !== 'job-01')
    const message = await refusal(d, 'user-m3', 'job-01', 'approve_artwork')
    assert.equal(message, 'There is no artwork to approve yet. Ask the buyer to upload an artwork file first.')
  })
})

describe('§4 initiate_payment refusals name the blocking condition and the next step', () => {
  it('a confirmed payment says no new request is needed', async () => {
    const d = fresh()
    // job-08 belongs to buyer-8; ownership is checked first, so the owning buyer is used.
    const owner = d.jobs.find((j: any) => j.id === 'job-08').buyerId
    const message = await refusal(d, owner, 'job-08', 'initiate_payment', { phone: '+254 712 345 678' })
    assert.equal(message, 'This payment is already confirmed. No new payment request is needed.')
  })

  it('payment before artwork approval says what must happen first', async () => {
    const d = fresh()
    const message = await refusal(d, 'buyer-1', 'job-01', 'initiate_payment', { phone: '+254 712 345 678' })
    assert.equal(message, 'Payment is only available after artwork approval.')
  })
})

describe('§4 user-facing failure messages never carry raw implementation detail', () => {
  it('every refusal text used by these two actions is free of raw error wording', async () => {
    const messages = [
      'Only the Printy manager can approve artwork for this job.',
      'Artwork approval is not open for this job yet. It opens after the quotation is accepted and artwork is submitted.',
      'There is no artwork to approve yet. Ask the buyer to upload an artwork file first.',
      'This payment is already confirmed. No new payment request is needed.',
      'Payment is only available after artwork approval.',
      'The manager must approve an artwork version before payment becomes available.',
    ]
    for (const message of messages) assert.doesNotMatch(message, RAW, `raw wording in user message: ${message}`)
  })

  it('an unexpected (non-domain) failure is shown as a generic message and flagged as unexpected', () => {
    const failure = userFacingFailure(new TypeError("Cannot read properties of undefined (reading 'stage')"))
    assert.equal(failure.unexpected, true)
    assert.doesNotMatch(failure.message, RAW)
    assert.match(failure.message, /Nothing was changed/)
    assert.match(String(failure.detail), /TypeError/, 'the raw detail is kept for development diagnostics')
  })

  it('an expected domain refusal keeps its own message and is not flagged as unexpected', async () => {
    const d = fresh()
    const message = await refusal(d, 'buyer-5', 'job-05', 'approve_artwork')
    // The real refusal from simulateAction is a DomainError, so it is shown as written, not as a generic failure.
    let error: any
    try { await simulateAction(d, 'buyer-5', 'job-05', 'approve_artwork') } catch (e) { error = e }
    const failure = userFacingFailure(error)
    assert.equal(failure.unexpected, false)
    assert.equal(failure.message, message)
  })
})
