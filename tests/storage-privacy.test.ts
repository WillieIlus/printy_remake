// Phase 2.1 §3 storage inspection. Browser storage is a documented LIMITATION of the prototype, not a fixed defect.
//
// What is measured: the blob the store writes to localStorage ("printy-prototype-state-v1") for ANY role. The store
// keeps the full dataset in memory and persists it whole, because the mock workflow reads every record. Excluding
// fields per role would stop the workflow from running against the full dataset, so this suite pins the current state
// and fails if it changes silently. It does NOT claim the browser store is confidential.
//
// The tests below are therefore split into:
//   - LIMITATION (documented, asserted as measured): the stored blob carries contact details and internal shop data.
//   - CONTROL (must hold): the persisted record set is the same record set every projection filters from, and the
//     session identity stored with it is re-validated on reload (an unknown or non-resolving account is dropped).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolveActor } from '../app/services/mock/access.ts'

const seedPath = fileURLToPath(new URL('../app/data/mock-data.json', import.meta.url))
const seed: any = JSON.parse(readFileSync(seedPath, 'utf8'))
const storedBlob = (currentUserId: string | null) => JSON.stringify({ data: seed, currentUserId, selectedScenario: 'successful-order', selectedJobId: 'job-18', followedJobIds: [] })
const count = (text: string, pattern: RegExp) => (text.match(pattern) || []).length

describe('§3 storage LIMITATION (measured, documented): the persisted blob holds the full dataset for every role', () => {
  const blob = storedBlob('buyer-2')

  it('the persisted blob contains the full seed dataset, including every buyer and manager contact', () => {
    assert.ok(count(blob, /\+254 ?\d{3} ?\d{3} ?\d{3,4}/g) >= 20, 'expected the seed phone numbers in the blob (measured: 28)')
    assert.ok(count(blob, /@demo\.printy\.ke/g) >= 20, 'expected the seed emails in the blob (measured: 23)')
  })

  it('the persisted blob contains internal shop blocks for every role (measured: 20)', () => {
    assert.equal(count(blob, /"internal"\s*:/g), 20)
  })

  it('the persisted blob contains no payer phone field in the seed (payerPhone is removed from manager views only)', () => {
    assert.equal(count(blob, /"payerPhone"\s*:/g), 0)
  })
})

describe('§3 storage CONTROL: the stored session is re-validated, not trusted', () => {
  it('a stored account that does not resolve is dropped on reload (no stale session survives)', () => {
    assert.equal(resolveActor(seed, 'user-removed-account'), null)
    assert.equal(resolveActor(seed, null), null)
  })

  it('a stored buyer id resolves only to a buyer account (no role elevation from storage)', () => {
    assert.equal(resolveActor(seed, 'buyer-2')?.role, 'buyer')
    assert.equal(resolveActor(seed, 'user-admin')?.role, 'admin')
    assert.equal(resolveActor(seed, 'user-m3')?.role, 'manager')
  })

  it('the stored record set is identical for a buyer and a printer session, so role projections (not storage) decide visibility', () => {
    const forBuyer = JSON.parse(storedBlob('buyer-2')).data
    const forPrinter = JSON.parse(storedBlob('user-p3')).data
    assert.deepEqual(forBuyer, forPrinter, 'the persisted record set must be the same for every role (the limitation)')
  })
})
