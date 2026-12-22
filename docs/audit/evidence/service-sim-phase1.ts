// Drives the REAL workflow service (simulateAction) against the REAL fixture.
// No UI involved: this tests the guards that the store and UI rely on.
import { simulateAction } from '/home/user/printy_remake/app/services/mock/workflow.ts'
import { readFileSync } from 'node:fs'

const seedText = readFileSync('/home/user/printy_remake/app/data/mock-data.json', 'utf8')
const fresh = (): any => JSON.parse(seedText)
const results: Array<{ id: string; expect: string; actual: string; ok: boolean }> = []

async function attempt(data: any, id: string, expectBlocked: boolean, expectation: string, role: any, jobId: string, action: string, payload?: any) {
  let actual: string
  try {
    actual = 'ALLOWED -> ' + (await simulateAction(data, role, jobId, action, payload))
  } catch (e: any) {
    actual = 'BLOCKED -> ' + e.message
  }
  const blocked = actual.startsWith('BLOCKED')
  results.push({ id, expect: expectation, actual, ok: blocked === expectBlocked })
  return actual
}
const job = (d: any, id: string) => d.jobs.find((j: any) => j.id === id)
const pay = (d: any, id: string) => d.payments.find((p: any) => p.jobId === id)
const log = (...args: any[]) => console.log(...args)

async function main() {
  // S1: retry a failed payment with a valid Kenyan mobile number
  {
    const d = fresh()
    await attempt(d, 'S1', false, 'ALLOWED (valid +254 7 number, failed attempt may be retried)', 'buyer', 'job-07', 'initiate_payment', { phone: '+254 712 345 678' })
    log('S1 job-07 payment after retry:', pay(d, 'job-07').state)
  }

  // S2: manager "Select another print partner" on job-12 — does it honour a manager choice?
  {
    const d = fresh()
    const before = job(d, 'job-12').printerId + '/' + job(d, 'job-12').shopId
    await attempt(d, 'S2', false, 'ALLOWED with a manager-selected partner', 'manager', 'job-12', 'reassign_printer')
    log('S2 job-12 partner before:', before, '| after:', job(d, 'job-12').printerId + '/' + job(d, 'job-12').shopId, '(no partner choice is taken as input)')
  }

  // S3: printer records production progress on an ASSIGNED job the printer has NOT accepted
  {
    const d = fresh()
    const before = job(d, 'job-09').detailState
    await attempt(d, 'S3', true, 'BLOCKED (assignment must be accepted first)', 'printer', 'job-09', 'production_update')
    log('S3 job-09 detailState', before, '->', job(d, 'job-09').detailState)
  }

  // S4: printer records production progress on a job whose assignment was declined
  {
    const d = fresh()
    await attempt(d, 'S4', true, 'BLOCKED (reassignment pending)', 'printer', 'job-12', 'production_update')
    log('S4 job-12 detailState ->', job(d, 'job-12').detailState)
  }

  // S5 / S6: completion without dispatch
  {
    const d = fresh()
    // Phase 1 correction: job-15 is seeded at Delivery after QC has already passed (seed fix).
    // A second quality_pass must therefore be BLOCKED; the original audit expectation (ALLOWED) assumed the pre-fix seed.
    await attempt(d, 'S6-setup', true, 'BLOCKED (job-15 already past QC; quality_pass not re-applicable)', 'manager', 'job-15', 'quality_pass')
    log('S6 job-15 after quality_pass:', job(d, 'job-15').stage, '/', job(d, 'job-15').detailState, '| QC records:', d.qualityChecks.filter((q: any) => q.jobId === 'job-15').length)
    await attempt(d, 'S6a', true, 'BLOCKED (cannot record failed handover before dispatch)', 'manager', 'job-15', 'record_delivery_failure')
    await attempt(d, 'S6b', true, 'BLOCKED (a failed delivery needs a dispatch)', 'printer', 'job-15', 'fail_delivery')
    await attempt(d, 'S6c', true, 'BLOCKED (no failed delivery to reschedule)', 'manager', 'job-15', 'reschedule_delivery')
    await attempt(d, 'S6d', true, 'BLOCKED (receipt cannot be confirmed before dispatch)', 'buyer', 'job-15', 'confirm_receipt')
    log('S6 final job-15:', job(d, 'job-15').stage, '/', job(d, 'job-15').detailState, '|', job(d, 'job-15').status)
    log('S6 delivery record:', JSON.stringify(d.deliveries.find((x: any) => x.jobId === 'job-15') ?? '(none)'))
  }

  // S7: artwork approval while the manager's own correction request is open
  {
    const d = fresh()
    await attempt(d, 'S7', true, 'BLOCKED (no new version submitted since correction request)', 'manager', 'job-05', 'approve_artwork')
    log('S7 job-05 artwork after approve attempt:', d.artwork.filter((a: any) => a.jobId === 'job-05').map((a: any) => a.version + ':' + a.reviewState).join(','))
  }

  // S9: payment initiated on a job whose payment is already confirmed (fixture job-08)
  {
    const d = fresh()
    log('S9 job-08 payment before:', pay(d, 'job-08').state, '| stage:', job(d, 'job-08').stage)
    await attempt(d, 'S9', true, 'BLOCKED (payment already confirmed)', 'buyer', 'job-08', 'initiate_payment', { phone: '254712345678' })
    log('S9 job-08 payment after:', pay(d, 'job-08').state)
  }

  // S10: admin performs manager-owned quality approval
  {
    const d = fresh()
    await attempt(d, 'S10', true, 'BLOCKED (quality approval is manager-owned)', 'admin', 'job-15', 'quality_pass')
  }

  // S11: production activity on a job whose payment FAILED (fixture job-14 is already in Quality Check)
  {
    const d = fresh()
    log('S11 fixture job-14 payment:', pay(d, 'job-14').state, '| stage:', job(d, 'job-14').stage, '| detail:', job(d, 'job-14').detailState)
    await attempt(d, 'S11', true, 'BLOCKED (payment not confirmed)', 'printer', 'job-14', 'production_update')
  }

  // S13: manager sets a buyer total with no floor relative to internal cost
  {
    const d = fresh()
    await attempt(d, 'S13', false, 'ALLOWED (no price floor exists)', 'manager', 'job-01', 'revise_quote', { total: 1 })
    const q = d.quotes.find((x: any) => x.id === 'quote-01')
    log('S13 quote-01 total:', q.total, '| internal:', JSON.stringify(q.internal))
  }

  // S14: fractional buyer total accepted (rounding rule absent)
  {
    const d = fresh()
    await attempt(d, 'S14', false, 'ALLOWED', 'manager', 'job-01', 'revise_quote', { total: 12345.67 })
    const q = d.quotes.find((x: any) => x.id === 'quote-01')
    log('S14 total stored:', q.total, '| internal sum:', q.internal.productionCost + q.internal.managerMarkup + q.internal.printyFee)
  }

  // S15: a manager-side revision after a buyer decline/accept — check revise blocked once artwork started
  {
    const d = fresh()
    await attempt(d, 'S15', true, 'BLOCKED (quote locked after artwork stage)', 'manager', 'job-04', 'revise_quote', { total: 30000 })
  }

  console.log('\n=== RESULTS (expect vs actual) ===')
  for (const r of results) console.log(`${r.ok ? 'MATCH   ' : 'MISMATCH'} ${r.id.padEnd(9)} expect: ${r.expect}\n          actual: ${r.actual}`)
}

main().catch((e) => { console.error('HARNESS ERROR', e); process.exit(1) })
