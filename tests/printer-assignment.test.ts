// Phase 2.1 §1.4: job-06 printer fixture, active session and assigned printer identity must agree.
// Job-06 has no printer until the manager assigns one. The printer account for each step is named explicitly.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { simulateAction } from '../app/services/mock/workflow.ts'
import { resolveActor } from '../app/services/mock/access.ts'

const seedPath = fileURLToPath(new URL('../app/data/mock-data.json', import.meta.url))
const fresh = (): any => JSON.parse(readFileSync(seedPath, 'utf8'))
const JOB = 'job-06'
const MANAGER = 'user-m3' // manager-3 manages job-06
const printerAccount = (printerId: string) => `user-p${printerId.replace('printer-', '')}`
const job = (d: any) => d.jobs.find((j: any) => j.id === JOB)
const run = (d: any, account: string, action: string, payload?: any) => simulateAction(d, account, JOB, action, payload)
async function refused(d: any, account: string, action: string, reason: RegExp, payload?: any) {
  const before = JSON.stringify(d)
  await assert.rejects(run(d, account, action, payload), (error: any) => {
    assert.match(error.message, reason)
    return true
  })
  assert.equal(JSON.stringify(d), before, `refused "${action}" by ${account} changed records`)
}

/** Brings job-06 to Production with payment confirmed, through the supported admin callback. */
async function confirmedProduction(): Promise<any> {
  const d = fresh()
  await simulateAction(d, 'user-admin', JOB, 'confirm_payment')
  assert.equal(job(d).stage, 'Production')
  assert.equal(job(d).printerId, null, 'job-06 must start with no printer')
  return d
}

describe('§1.4 job-06: unassigned printer cannot act; assigned printer can; reassignment moves authority', () => {
  it('the seed fixture is consistent: job-06 has no printer and its printer-less state is explicit', () => {
    const d = fresh()
    assert.equal(job(d).printerId, null)
    assert.equal(job(d).shopId, null)
    assert.equal(job(d).assignmentHistory, undefined, 'seed has no assignment history; history is created by actions')
    assert.equal(resolveActor(d, MANAGER)?.role, 'manager')
  })

  it('an unassigned printer account cannot accept or update production on job-06 (ownership refusal)', async () => {
    const d = await confirmedProduction()
    await refused(d, 'user-p1', 'accept_assignment', /^This job is not available to your account\.$/)
    await refused(d, 'user-p1', 'production_update', /^This job is not available to your account\.$/)
  })

  it('the manager assigns a printer explicitly; history records the assignment', async () => {
    const d = await confirmedProduction()
    await run(d, MANAGER, 'assign_printer')
    const assigned = job(d).printerId
    assert.ok(assigned, 'assignment did not name a printer')
    assert.equal(job(d).detailState, 'assigned')
    assert.deepEqual(job(d).assignmentHistory.map((h: any) => [h.printerId, h.state]), [[assigned, 'assigned']])
  })

  it('the assigned printer can accept and record progress; a different printer cannot', async () => {
    const d = await confirmedProduction()
    await run(d, MANAGER, 'assign_printer')
    const owner = printerAccount(job(d).printerId)
    const other = printerAccount(fresh().printers.find((p: any) => p.id !== job(d).printerId).id)
    await refused(d, other, 'accept_assignment', /^This job is not available to your account\.$/)
    await run(d, owner, 'accept_assignment')
    assert.equal(job(d).detailState, 'accepted')
    await run(d, owner, 'production_update')
  })

  it('after decline and reassignment the previous printer loses authority; history keeps both printers', async () => {
    const d = await confirmedProduction()
    await run(d, MANAGER, 'assign_printer')
    const first = job(d).printerId
    const firstAccount = printerAccount(first)
    await run(d, firstAccount, 'reject_assignment', { note: 'Substrate not in stock this week.' })
    assert.equal(job(d).detailState, 'reassignment_required')
    const replacement = fresh().printers.find((p: any) => p.id !== first).id
    await run(d, MANAGER, 'reassign_printer', { printerId: replacement })
    assert.equal(job(d).printerId, replacement)
    assert.equal(job(d).detailState, 'assigned')

    // The previous printer is refused on every action for this job, and the records do not change.
    await refused(d, firstAccount, 'accept_assignment', /^This job is not available to your account\.$/)
    await refused(d, firstAccount, 'production_update', /^This job is not available to your account\.$/)

    // The reassignment history is intact: the first printer's assignment is marked declined, the replacement is current.
    assert.deepEqual(job(d).assignmentHistory.map((h: any) => [h.printerId, h.state]), [[first, 'declined'], [replacement, 'assigned']])
    // The timeline keeps the decline and the new assignment as well.
    const titles = job(d).timeline.map((e: any) => e.title)
    assert.ok(titles.includes('Assignment declined'))
    assert.ok(titles.includes('New production partner selected'))
  })

  it('the replacement printer can accept; the manager cannot reassign to the printer that declined', async () => {
    const d = await confirmedProduction()
    await run(d, MANAGER, 'assign_printer')
    const first = job(d).printerId
    await run(d, printerAccount(first), 'reject_assignment', { note: 'Capacity.' })
    await refused(d, MANAGER, 'reassign_printer', /The partner that declined cannot receive the same job again/, { printerId: first })
    const replacement = fresh().printers.find((p: any) => p.id !== first).id
    await run(d, MANAGER, 'reassign_printer', { printerId: replacement })
    await run(d, printerAccount(replacement), 'accept_assignment')
    assert.equal(job(d).detailState, 'accepted')
  })

  it('reassignment never happens automatically: reassign without a named printer is refused and changes nothing', async () => {
    const d = await confirmedProduction()
    await run(d, MANAGER, 'assign_printer')
    await run(d, printerAccount(job(d).printerId), 'reject_assignment', { note: 'Capacity.' })
    await refused(d, MANAGER, 'reassign_printer', /No partner is selected automatically/)
  })
})
