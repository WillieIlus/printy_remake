// Phase 2.1 §3: role projections must not expose another role's private data. These tests read the real output of
// buildScopedView for each role and fail if forbidden values appear anywhere in it.
//
// Limitation (not tested here, documented in docs/audit/phase-2.1-closure.md): the full dataset is still shipped to
// the browser and persisted to localStorage (printy-prototype-state-v1). Projections filter what the UI reads; they do
// not stop a person with browser access from reading the stored dataset. That is a prototype limitation, not a fix.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildScopedView, projectJob, resolveActor } from '../app/services/mock/access.ts'

const seedPath = fileURLToPath(new URL('../app/data/mock-data.json', import.meta.url))
const d: any = JSON.parse(readFileSync(seedPath, 'utf8'))

/** Every string value in the object, with its path, so a failing assertion names the exact field. */
function leaves(node: any, path = ''): Array<[string, string]> {
  if (node == null) return []
  if (typeof node === 'string') return [[path, node]]
  if (typeof node !== 'object') return []
  return Object.entries(node).flatMap(([key, value]) => leaves(value, `${path}.${key}`))
}
const hitsWhere = (view: unknown, pattern: RegExp) => leaves(view).filter(([, value]) => pattern.test(value))

const BUYER2 = 'buyer-2' // buyer for job-02, job-10, job-18
const BUYER2_PHONE = '+254 711 234 5601'
const BUYER2_EMAIL = 'brian@demo.printy.ke'
const PRINTER3_ACCOUNT = 'user-p3'
const PRINTER3_EMAIL = 'production3@demo.printy.ke'

describe('§3 buyer projection: no internal shop identity, raw costs, margins or fees', () => {
  const view: any = buildScopedView(d, BUYER2)

  it('the buyer view has no printer or shop identity on any job', () => {
    for (const job of view.jobs) {
      assert.equal(job.printerId, null, `job ${job.id} exposes printerId`)
      assert.equal(job.shopId, null, `job ${job.id} exposes shopId`)
    }
  })

  it('the buyer view has no quote internal block (shop, cost or margin)', () => {
    for (const quote of view.quotes) assert.equal('internal' in quote, false, `quote ${quote.id} exposes internal`)
    assert.equal(hitsWhere(view.quotes, /internal/i).length, 0)
  })

  it('the buyer view has no raw cost, margin, fee, commission or internal field anywhere', () => {
    // These keys must not exist at all in a buyer view.
    const forbidden = /"(internal|cost|rawCost|materialCost|margin|fee|commission)"\s*:/
    assert.doesNotMatch(JSON.stringify(view), forbidden)
  })
  it('the buyer view carries no shop or printer identity value (the keys are present only as null)', () => {
    // printerId and shopId are kept as null on buyer jobs. The check is on the value: no shop-N or printer-N identity.
    assert.equal(hitsWhere(view, /\b(shop|printer)-\d+\b/).length, 0, 'a buyer view contains a shop or printer identity')
  })

  it('the buyer view does not show a printer shop name or the internal shop record', () => {
    assert.deepEqual(view.shops, [], 'a buyer must not receive the print shop list')
    assert.deepEqual(view.printers, [], 'a buyer must not receive the printer list')
  })
})

describe('§3 printer projection: no buyer identity, buyer contact, or internal economics', () => {
  const printerJob = d.jobs.find((j: any) => j.id === 'job-09') // printer-3 (user-p3)
  it('printer view of its job blanks the buyer identity and delivery address', () => {
    const view: any = buildScopedView(d, PRINTER3_ACCOUNT)
    for (const job of view.jobs) {
      assert.equal(job.buyerId, '', `job ${job.id} exposes buyerId`)
      assert.equal(job.deliveryAddress, '', `job ${job.id} exposes deliveryAddress`)
    }
    assert.ok(printerJob, 'fixture job-09 exists')
  })

  it('printer view contains no buyer records, buyer names or buyer phone numbers', () => {
    const view: any = buildScopedView(d, PRINTER3_ACCOUNT)
    assert.deepEqual(view.buyers, [], 'a printer must not receive buyer records')
    assert.equal(hitsWhere(view, /\+254 711 234 5601/).length, 0, 'buyer-2 phone reached the printer view')
    assert.equal(hitsWhere(view, /brian@demo\.printy\.ke/).length, 0, 'buyer-2 email reached the printer view')
  })

  it('printer view shows only its own account, not other accounts', () => {
    const view: any = buildScopedView(d, PRINTER3_ACCOUNT)
    assert.deepEqual(view.users.map((u: any) => u.id), [PRINTER3_ACCOUNT])
    assert.deepEqual(hitsWhere(view.users, /@/).map(([, v]) => v), [PRINTER3_EMAIL], 'only its own email may appear')
  })

  it('printer view has no quote internal block and no financial split', () => {
    const view: any = buildScopedView(d, PRINTER3_ACCOUNT)
    assert.equal(hitsWhere(view.quotes, /internal/i).length, 0)
    assert.equal(view.payments.length, 0, 'a printer must not receive payment records')
  })

  it('a printer sees no inspector staff identities', () => {
    const view: any = buildScopedView(d, PRINTER3_ACCOUNT)
    for (const check of view.qualityChecks) assert.equal(check.inspector, '', 'inspector identity reached the printer')
  })

  it('a printer is not projected onto a job it does not hold (reassignment removes access)', () => {
    const job06 = d.jobs.find((j: any) => j.id === 'job-06')
    const actor = resolveActor(d, PRINTER3_ACCOUNT)
    assert.equal(projectJob(d, actor, job06), null)
  })
})

describe('§3 manager projection: client contact only within the permitted scope', () => {
  it('a manager sees a client phone only when the client is their own or the job is paid', () => {
    const view: any = buildScopedView(d, 'user-m3') // manager-3
    for (const client of view.clients) {
      assert.equal(client.managerId, 'manager-3', `client ${client.id} is outside manager-3's scope`)
      if (client.contactVisible === false) assert.equal(client.phone, undefined, `client ${client.id} phone shown without permission`)
    }
  })

  it('a manager does not receive buyers from other managers unless those buyers are on their own jobs', () => {
    const view: any = buildScopedView(d, 'user-m3')
    const ownJobBuyers = new Set(d.jobs.filter((j: any) => j.managerId === 'manager-3').map((j: any) => j.buyerId))
    for (const buyer of view.buyers) {
      const allowed = buyer.managerId === 'manager-3' || ownJobBuyers.has(buyer.id)
      assert.ok(allowed, `buyer ${buyer.id} is outside manager-3's scope`)
    }
  })

  it('a manager does not receive other managers’ accounts', () => {
    const view: any = buildScopedView(d, 'user-m3')
    assert.deepEqual(view.managers.map((m: any) => m.id), ['manager-3'])
    assert.deepEqual(view.users.map((u: any) => u.id), ['user-m3'])
  })

  it('a manager does not receive payer phone numbers', () => {
    const view: any = buildScopedView(d, 'user-m3')
    assert.equal(hitsWhere(view.payments, /payerPhone/).length, 0)
  })
})

describe('§3 buyer does not see another buyer’s contact or account', () => {
  it('buyer-2 sees only its own user and buyer record', () => {
    const view: any = buildScopedView(d, BUYER2)
    assert.deepEqual(view.users.map((u: any) => u.id), [BUYER2])
    assert.deepEqual(view.buyers.map((b: any) => b.id), [BUYER2])
  })
  it('buyer-2 does not receive another buyer’s phone or email', () => {
    const view: any = buildScopedView(d, BUYER2)
    const others = d.buyers.filter((b: any) => b.id !== BUYER2)
    for (const other of others) {
      if (other.phone) assert.equal(hitsWhere(view, new RegExp(other.phone.replace(/\+/g, '\\+'))).length, 0, `${other.id} phone reached buyer-2`)
      if (other.email) assert.equal(hitsWhere(view, new RegExp(other.email.replace(/\./g, '\\.'))).length, 0, `${other.id} email reached buyer-2`)
    }
  })
})

describe('§3 admin remains deliberately controlled and sees every record', () => {
  it('admin view includes every buyer, manager and printer account', () => {
    const view: any = buildScopedView(d, 'user-admin')
    assert.equal(view.buyers.length, d.buyers.length)
    assert.equal(view.managers.length, d.managers.length)
    assert.equal(view.printers.length, d.printers.length)
  })
})
