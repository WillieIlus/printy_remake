// Phase 2 role privacy and authorization tests.
// Direct calls to the real services (simulateAction, sendJobMessage, selectInternalShop) and to the
// projection (buildScopedView). No browser. Run with: yarn test:access
//
// Every rejected call asserts that the dataset is byte-identical afterwards: a rejected action changes nothing.
// Positive controls are included in every role block so a blanket denial cannot pass.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { simulateAction, sendJobMessage, selectInternalShop } from '../app/services/mock/workflow.ts'
import { buildScopedView, resolveActor } from '../app/services/mock/access.ts'

const seedPath = fileURLToPath(new URL('../app/data/mock-data.json', import.meta.url))
const fresh = (): any => JSON.parse(readFileSync(seedPath, 'utf8'))
const job = (d: any, id: string) => d.jobs.find((j: any) => j.id === id)
const jsonOf = (d: any) => JSON.stringify(d)

type Result = { ok: true; message: string } | { ok: false; message: string }
async function as(d: any, userId: string | null, jobId: string, action: string, payload?: any): Promise<Result> {
  try { return { ok: true, message: await simulateAction(d, userId, jobId, action, payload) } }
  catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) } }
}
/** Direct call that must be refused by authorization, with no change to any record. */
async function refused(d: any, userId: string | null, jobId: string, action: string, reason: RegExp, payload?: any) {
  const before = jsonOf(d)
  const r = await as(d, userId, jobId, action, payload)
  assert.equal(r.ok, false, `${userId} ${action} ${jobId} should be refused, but was accepted: ${r.message}`)
  assert.match(r.message, reason, `${userId} ${action} ${jobId}: unexpected refusal text`)
  assert.equal(jsonOf(d), before, `${userId} ${action} ${jobId}: a refused call changed records`)
}
/** Authorized call that must succeed. */
async function allowed(d: any, userId: string, jobId: string, action: string, payload?: any) {
  const r = await as(d, userId, jobId, action, payload)
  assert.equal(r.ok, true, `${userId} ${action} ${jobId} should be allowed: ${r.message}`)
  return r.message
}
const NOT_YOURS = /not available to your account/
const NOT_ALLOWED = /not available for your account/
const INTERNAL_TEXT = /Choose another production partner|Accept or decline|Select another production partner|Printer declined|Assignment declined|Printer acceptance/i

// ---------------------------------------------------------------- session and identity

describe('Phase 2 identity: the session decides the role', () => {
  it('resolves each demo account to exactly one role, and admin is only user-admin', () => {
    const d = fresh()
    assert.equal(resolveActor(d, 'buyer-1')?.role, 'buyer')
    assert.equal(resolveActor(d, 'user-m3')?.role, 'manager')
    assert.equal(resolveActor(d, 'user-p3')?.role, 'printer')
    assert.equal(resolveActor(d, 'user-admin')?.role, 'admin')
    assert.equal(resolveActor(d, 'user-m1')?.managerId, 'manager-1')
    assert.equal(resolveActor(d, 'user-p6')?.printerId, 'printer-6')
  })

  it('unknown, missing and signed-out identities resolve to nothing and see nothing', async () => {
    const d = fresh()
    assert.equal(resolveActor(d, null), null)
    assert.equal(resolveActor(d, 'buyer-999'), null)
    assert.equal(resolveActor(d, 'manager-1'), null, 'a manager id is not a session account')
    const view = buildScopedView(d, null)
    assert.equal(view.actor, null)
    assert.equal(view.jobs.length + view.quotes.length + view.notifications.length + view.users.length, 0)
    await refused(d, null, 'job-01', 'accept_quote', /Sign in/)
  })

  it('an account id cannot be used with another role (no role spoofing through the service)', async () => {
    const d = fresh()
    // buyer-1 claiming to be a manager or admin gets only the buyer's own view and actions.
    assert.equal(resolveActor(d, 'buyer-1')?.role, 'buyer')
    await refused(d, 'buyer-1', 'job-03', 'approve_artwork', NOT_YOURS)
    await refused(d, 'buyer-1', 'job-01', 'confirm_payment', NOT_ALLOWED)
  })
})

// ---------------------------------------------------------------- buyer

describe('Buyer matrix', () => {
  it('sees only their own jobs, quotes, payments, messages and users', () => {
    const d = fresh()
    const v = buildScopedView(d, 'buyer-1')
    assert.ok(v.jobs.length > 0, 'positive control: buyer-1 has jobs')
    assert.ok(v.jobs.every((j: any) => j.buyerId === 'buyer-1'))
    assert.ok(v.quotes.every((q: any) => q.buyerId === 'buyer-1'))
    assert.ok(v.payments.every((p: any) => p.buyerId === 'buyer-1'))
    assert.ok(v.messages.every((m: any) => job(d, m.jobId).buyerId === 'buyer-1'))
    assert.deepEqual(v.users.map((u: any) => u.id), ['buyer-1'])
    assert.ok(v.buyers.every((b: any) => b.id === 'buyer-1'))
  })

  it('never sees a job, quote, payment or message of another buyer', () => {
    const d = fresh()
    const v = buildScopedView(d, 'buyer-1')
    assert.ok(!v.jobs.some((j: any) => j.id === 'job-02'))
    assert.ok(!v.quotes.some((q: any) => q.jobId === 'job-02'))
    assert.ok(!v.payments.some((p: any) => p.jobId === 'job-02'))
    assert.ok(!v.messages.some((m: any) => m.jobId === 'job-02'))
  })

  it('job projection hides print-shop and printer identity, and internal shop economics', () => {
    const d = fresh()
    const j = buildScopedView(d, 'buyer-1').jobs.find((x: any) => x.id === 'job-09')!
    assert.ok(j, 'positive control: job-09 belongs to buyer-1')
    assert.equal(j.printerId, null)
    assert.equal(j.shopId, null)
    const q = buildScopedView(d, 'buyer-1').quotes.find((x: any) => x.jobId === 'job-09')!
    assert.equal((q as any).internal, undefined, 'quote economics are manager-only')
  })

  it('draft quotations are never shown to the buyer', () => {
    const d = fresh()
    const v = buildScopedView(d, 'buyer-2')
    assert.equal(v.quotes.some((q: any) => q.status === 'draft'), false)
    assert.equal(v.jobs.find((j: any) => j.id === 'job-02') !== undefined, true, 'the job itself stays visible')
  })

  it('buyer timeline and next action carry no internal assignment, reassignment or note text', () => {
    const d = fresh()
    for (const j of buildScopedView(d, 'buyer-4').jobs) {
      assert.doesNotMatch(j.nextAction, INTERNAL_TEXT, `${j.id} nextAction`)
      for (const e of j.timeline) {
        assert.doesNotMatch(`${e.title} ${e.description} ${e.actor}`, INTERNAL_TEXT, `${j.id} event ${e.title}`)
      }
    }
    const declined = buildScopedView(d, 'buyer-4').jobs.find((j: any) => j.id === 'job-12')!
    assert.equal(declined.nextAction.includes('Select another'), false, 'the manager instruction is replaced')
    assert.match(declined.nextAction, /manager/i)
  })

  it('buyer notifications carry no internal instruction and only their own items', () => {
    const d = fresh()
    const n = buildScopedView(d, 'buyer-1').notifications
    assert.ok(n.length > 0, 'positive control')
    assert.ok(n.every((x: any) => x.userId === 'buyer-1'))
    for (const x of n) assert.doesNotMatch(`${x.title} ${x.message}`, INTERNAL_TEXT)
  })

  it('buyer cannot run manager, printer or admin actions on their own job', async () => {
    const d = fresh()
    await refused(d, 'buyer-6', 'job-14', 'quality_pass', NOT_ALLOWED)
    await refused(d, 'buyer-6', 'job-14', 'fail_payment', NOT_ALLOWED)
    await refused(d, 'buyer-6', 'job-14', 'production_update', NOT_ALLOWED)
  })

  it('buyer cannot act on another buyer job, even with a valid action name', async () => {
    const d = fresh()
    await refused(d, 'buyer-1', 'job-02', 'accept_quote', NOT_YOURS)
    await refused(d, 'buyer-1', 'job-02', 'initiate_payment', NOT_YOURS, { phone: '+254 712 345 678' })
    await refused(d, 'buyer-1', 'job-02', 'cancel_request', NOT_YOURS)
  })

  it('buyer can act on their own job (positive control)', async () => {
    const d = fresh()
    await allowed(d, 'buyer-1', 'job-01', 'request_revision')
    assert.equal(job(d, 'job-01').detailState, 'revision_requested')
  })

  it('buyer can send a message on their own job, not another buyer job', async () => {
    const d = fresh()
    const before = d.messages.length
    sendJobMessage(d, 'buyer-1', 'job-01', 'Can we change the delivery date?')
    assert.equal(d.messages.length, before + 1)
    assert.equal(d.messages[0].senderRole, 'buyer')
    assert.equal(d.messages[0].recipientRole, 'manager')
    assert.throws(() => sendJobMessage(d, 'buyer-1', 'job-02', 'hello'), NOT_YOURS)
  })

  it('buyer cannot select a production partner or see an internal shop choice', () => {
    const d = fresh()
    const before = jsonOf(d)
    assert.throws(() => selectInternalShop(d, 'buyer-1', 'quote-01', 'shop-2'), /Only the assigned manager/)
    assert.equal(jsonOf(d), before)
  })
})

// ---------------------------------------------------------------- manager

describe('Manager matrix', () => {
  it('sees only managed jobs, own quotes, and own profile among managers', () => {
    const d = fresh()
    const v = buildScopedView(d, 'user-m3')
    assert.ok(v.jobs.length > 0, 'positive control')
    assert.ok(v.jobs.every((j: any) => j.managerId === 'manager-3'))
    assert.ok(v.quotes.every((q: any) => q.managerId === 'manager-3'))
    assert.deepEqual(v.managers.map((m: any) => m.id), ['manager-3'])
    assert.deepEqual(v.users.map((u: any) => u.id), ['user-m3'])
  })

  it('never sees another manager job, quote or quote request', () => {
    const d = fresh()
    const v = buildScopedView(d, 'user-m3')
    assert.ok(!v.jobs.some((j: any) => j.managerId !== 'manager-3'))
    assert.ok(!v.quotes.some((q: any) => q.managerId !== 'manager-3'))
    assert.ok(!v.quoteRequests.some((r: any) => r.managerId !== 'manager-3'))
  })

  it('client identity is hidden unless the manager originated the client or the job is paid', () => {
    const d = fresh()
    const v = buildScopedView(d, 'user-m3')
    // buyer-8 originates with manager-3 (own client): visible. buyer-1 is manager-1's client; on a manager-3 job it is hidden until paid.
    const own = v.buyers.find((b: any) => b.id === 'buyer-8')!
    assert.ok(own.email && own.phone, 'originating client contact is visible')
    const other = v.buyers.find((b: any) => b.id === 'buyer-1')
    if (other) {
      assert.equal((other as any).phone, undefined, 'unpaid, non-originated client has no phone')
      assert.equal((other as any).email, undefined)
    }
  })

  it('cannot revise, assign or reassign another manager quote or job', async () => {
    const d = fresh()
    await refused(d, 'user-m1', 'job-02', 'revise_quote', NOT_YOURS, { total: 1 })
    await refused(d, 'user-m1', 'job-03', 'assign_printer', NOT_YOURS)
    await refused(d, 'user-m1', 'job-12', 'reassign_printer', NOT_YOURS, { printerId: 'printer-2' })
  })

  it('cannot select an internal partner on another manager quote', () => {
    const d = fresh()
    const before = jsonOf(d)
    assert.throws(() => selectInternalShop(d, 'user-m1', 'quote-02', 'shop-1'), /not available to your account/)
    assert.equal(jsonOf(d), before)
  })

  it('cannot run admin payment callbacks or printer actions', async () => {
    const d = fresh()
    await refused(d, 'user-m3', 'job-06', 'confirm_payment', NOT_ALLOWED)
    await refused(d, 'user-m3', 'job-06', 'timeout_payment', NOT_ALLOWED)
    await refused(d, 'user-m3', 'job-06', 'fail_payment', NOT_ALLOWED)
    await refused(d, 'user-m1', 'job-09', 'accept_assignment', NOT_ALLOWED)
  })

  it('manager may send a message on a job it manages (positive control), not one it does not', () => {
    const d = fresh()
    sendJobMessage(d, 'user-m3', 'job-01', 'Your quotation is ready.')
    assert.equal(d.messages[0].senderRole, 'manager')
    assert.throws(() => sendJobMessage(d, 'user-m1', 'job-01', 'hello'), NOT_YOURS)
  })

  it('may prepare or revise a quote on their own job (positive control)', async () => {
    const d = fresh()
    const quote = d.quotes.find((q: any) => q.jobId === 'job-03')
    assert.equal(job(d, 'job-03').stage, 'Quote')
    await allowed(d, 'user-m5', 'job-03', 'revise_quote', { total: quote.total || 15000 })
  })

  it('manager cannot run quality or dispatch on another manager job, and quality is not an admin action', async () => {
    const d = fresh()
    await refused(d, 'user-m3', 'job-14', 'quality_pass', NOT_YOURS)
    await refused(d, 'user-m3', 'job-15', 'dispatch_delivery', NOT_YOURS)
  })
})

// ---------------------------------------------------------------- printer

describe('Printer matrix', () => {
  it('sees only jobs currently assigned to its printer account', () => {
    const d = fresh()
    const v = buildScopedView(d, 'user-p3')
    assert.ok(v.jobs.length > 0, 'positive control: printer-3 has job-09')
    assert.ok(v.jobs.every((j: any) => j.printerId === 'printer-3'))
    assert.deepEqual(v.users.map((u: any) => u.id), ['user-p3'])
    assert.deepEqual(v.printers.map((p: any) => p.id), ['printer-3'])
  })

  it('job view omits client identity, phone, email, delivery address and payment records', () => {
    const d = fresh()
    const v = buildScopedView(d, 'user-p3')
    assert.equal(v.buyers.length, 0)
    assert.equal(v.managers.length, 0)
    assert.equal(v.payments.length, 0)
    assert.equal(v.messages.length, 0)
    for (const j of v.jobs) {
      assert.equal(j.buyerId, '')
      assert.equal(j.deliveryAddress, '')
      assert.doesNotMatch(JSON.stringify(j), /710 234|@demo\.printy\.ke|Amina Kamau|Kamau|Brian Wairimu/)
    }
    assert.equal(v.clients.length, 0)
  })

  it('approved artwork is shown without the customer uploader name', () => {
    const d = fresh()
    const art = buildScopedView(d, 'user-p2').artwork
    for (const file of art) {
      assert.notEqual(file.uploadedBy, 'Brian Wairimu')
      assert.equal(file.reviewState, 'approved')
    }
  })

  it('shows no quote breakdown, manager margin or Printy fee', () => {
    const d = fresh()
    const v = buildScopedView(d, 'user-p3')
    assert.equal(v.quotes.length, 0)
    assert.doesNotMatch(JSON.stringify(v), /managerMarkup|printyFee|productionCost/)
  })

  it('cannot message a buyer or the manager directly', () => {
    const d = fresh()
    const before = d.messages.length
    assert.throws(() => sendJobMessage(d, 'user-p3', 'job-09', 'Hello'), /Printers cannot message buyers directly/)
    assert.equal(d.messages.length, before)
  })

  it('cannot update a job it is not assigned to, and cannot update an unassigned job', async () => {
    const d = fresh()
    await refused(d, 'user-p1', 'job-09', 'production_update', NOT_YOURS)
    await refused(d, 'user-p2', 'job-06', 'production_update', NOT_YOURS)
    await refused(d, 'user-p1', 'job-06', 'report_delay', NOT_YOURS)
  })

  it('cannot accept, decline or update a job before the assignment is accepted (positive control: assigned job)', async () => {
    const d = fresh()
    await refused(d, 'user-p3', 'job-09', 'production_update', /Accept the production assignment|Production progress cannot/)
    await allowed(d, 'user-p3', 'job-09', 'accept_assignment')
  })

  it('cannot decline an assignment after it has accepted (only before acceptance)', async () => {
    const d = fresh()
    await refused(d, 'user-p4', 'job-10', 'reject_assignment', /cannot be rejected now/, { note: 'busy' })
  })

  it('cannot run manager or admin actions', async () => {
    const d = fresh()
    await refused(d, 'user-p3', 'job-09', 'approve_artwork', NOT_ALLOWED)
    await refused(d, 'user-p3', 'job-09', 'quality_pass', NOT_ALLOWED)
    await refused(d, 'user-p3', 'job-09', 'confirm_payment', NOT_ALLOWED)
    await refused(d, 'user-p3', 'job-09', 'reassign_printer', NOT_ALLOWED, { printerId: 'printer-2' })
  })

  it('loses authority immediately after reassignment; the new partner gains it', async () => {
    const d = fresh()
    assert.equal(job(d, 'job-12').printerId, 'printer-6')
    assert.ok(buildScopedView(d, 'user-p6').jobs.some((j: any) => j.id === 'job-12'))
    await allowed(d, 'user-m4', 'job-12', 'reassign_printer', { printerId: 'printer-2' })
    assert.equal(job(d, 'job-12').printerId, 'printer-2')
    assert.equal(job(d, 'job-12').shopId, 'shop-2')
    assert.ok(!buildScopedView(d, 'user-p6').jobs.some((j: any) => j.id === 'job-12'), 'old partner no longer sees the job')
    assert.ok(!buildScopedView(d, 'user-p6').notifications.some((n: any) => n.jobId === 'job-12'), 'old tickets leave the feed')
    assert.ok(buildScopedView(d, 'user-p2').jobs.some((j: any) => j.id === 'job-12'), 'new partner sees the job')
    await refused(d, 'user-p6', 'job-12', 'production_update', NOT_YOURS)
  })
})

// ---------------------------------------------------------------- reassignment (no automatic choice)

describe('Printer reassignment is explicit and manager-only', () => {
  it('requires a named replacement; nothing is chosen automatically', async () => {
    const d = fresh()
    const before = jsonOf(d)
    const r = await as(d, 'user-m4', 'job-12', 'reassign_printer', {})
    assert.equal(r.ok, false)
    assert.match(r.message, /Choose a production partner/)
    assert.equal(jsonOf(d), before)
  })

  it('refuses the partner that declined, and an unknown partner', async () => {
    const d = fresh()
    await refused(d, 'user-m4', 'job-12', 'reassign_printer', /different production partner/, { printerId: 'printer-6' })
    await refused(d, 'user-m4', 'job-12', 'reassign_printer', /Choose a production partner/, { printerId: 'printer-99' })
  })

  it('a buyer or printer cannot reassign', async () => {
    const d = fresh()
    await refused(d, 'buyer-4', 'job-12', 'reassign_printer', NOT_ALLOWED, { printerId: 'printer-2' })
    await refused(d, 'user-p6', 'job-12', 'reassign_printer', NOT_ALLOWED, { printerId: 'printer-2' })
  })
})

// ---------------------------------------------------------------- admin

describe('Admin matrix', () => {
  it('oversees every job and account, but has no buyer or printer relationship', () => {
    const d = fresh()
    const v = buildScopedView(d, 'user-admin')
    assert.equal(v.jobs.length, d.jobs.length)
    assert.equal(v.users.length, d.users.length)
    assert.equal(v.actor?.role, 'admin')
  })

  it('may simulate the payment-provider callbacks (positive control)', async () => {
    const d = fresh()
    await allowed(d, 'user-admin', 'job-06', 'confirm_payment')
    assert.equal(d.payments.find((p: any) => p.jobId === 'job-06').state, 'confirmed')
  })

  it('is refused manager, printer and buyer actions (no quality, dispatch, quote or artwork)', async () => {
    const d = fresh()
    await refused(d, 'user-admin', 'job-14', 'quality_pass', NOT_ALLOWED)
    await refused(d, 'user-admin', 'job-14', 'quality_fail', NOT_ALLOWED)
    await refused(d, 'user-admin', 'job-15', 'dispatch_delivery', NOT_ALLOWED)
    await refused(d, 'user-admin', 'job-01', 'accept_quote', NOT_ALLOWED)
    await refused(d, 'user-admin', 'job-09', 'accept_assignment', NOT_ALLOWED)
    await refused(d, 'user-admin', 'job-03', 'approve_artwork', NOT_ALLOWED)
  })

  it('cannot take part in buyer-manager conversation', () => {
    const d = fresh()
    const before = d.messages.length
    assert.throws(() => sendJobMessage(d, 'user-admin', 'job-01', 'hi'), /only available to the buyer and their manager/)
    assert.equal(d.messages.length, before)
  })

  it('is not in the manager or buyer role lists, so ordinary role selection cannot reach it', () => {
    const d = fresh()
    assert.equal(buildScopedView(d, 'user-m1').users.some((u: any) => u.role === 'admin'), false)
    assert.equal(buildScopedView(d, 'buyer-1').users.some((u: any) => u.role === 'admin'), false)
    assert.equal(buildScopedView(d, 'user-p1').users.some((u: any) => u.role === 'admin'), false)
  })
})

// ---------------------------------------------------------------- messages and notifications

describe('Message and notification boundaries', () => {
  it('printers receive no messages; buyers and managers see only their own conversation', () => {
    const d = fresh()
    assert.equal(buildScopedView(d, 'user-p3').messages.length, 0)
    assert.ok(buildScopedView(d, 'buyer-2').messages.length > 0)
    assert.ok(buildScopedView(d, 'buyer-2').messages.every((m: any) => d.jobs.find((j: any) => j.id === m.jobId).buyerId === 'buyer-2'))
    assert.ok(buildScopedView(d, 'user-m3').messages.every((m: any) => d.jobs.find((j: any) => j.id === m.jobId).managerId === 'manager-3'))
  })

  it('a manager message feed never includes a buyer-to-other-manager conversation', () => {
    const d = fresh()
    const ids = new Set(buildScopedView(d, 'user-m1').messages.map((m: any) => m.jobId))
    for (const id of ids) assert.equal(job(d, id).managerId, 'manager-1')
  })

  it('printer notifications are limited to jobs the printer currently holds', () => {
    const d = fresh()
    for (const n of buildScopedView(d, 'user-p3').notifications) assert.equal(job(d, n.jobId).printerId, 'printer-3')
  })
})

describe('Printer view contains no buyer or manager identity (all printers, all jobs)', () => {
  it('no buyer name, email, phone, and no manager name appears in any printer projection', () => {
    const d = fresh()
    for (const p of d.printers) {
      const s = JSON.stringify(buildScopedView(d, 'user-' + p.id.replace('printer-', 'p')))
      for (const b of d.buyers) {
        assert.equal(s.includes(b.name), false, `${p.id} sees buyer name ${b.name}`)
        assert.equal(s.includes(b.email), false, `${p.id} sees buyer email`)
        assert.equal(s.includes(b.phone), false, `${p.id} sees buyer phone`)
      }
      for (const m of d.managers) assert.equal(s.includes(m.name), false, `${p.id} sees manager name ${m.name}`)
    }
  })

  it('job-10 artwork uploaded by a customer is shown to its printer without the customer name (the Phase 1.1 open item)', () => {
    const d = fresh()
    assert.equal(job(d, 'job-10').printerId, 'printer-4')
    const art = buildScopedView(d, 'user-p4').artwork.filter((a: any) => a.jobId === 'job-10')
    assert.ok(art.length > 0, 'positive control: the printer sees approved artwork for its job')
    for (const a of art) assert.notEqual(a.uploadedBy, 'Brian Wairimu')
  })
})

// ---------------------------------------------------------------- seed alignment

describe('Seed: each assigned printer belongs to the job shop', () => {
  it('every job with a printer has printer.shopId equal to job.shopId', () => {
    const d = fresh()
    for (const j of d.jobs) {
      if (!j.printerId) continue
      const p = d.printers.find((x: any) => x.id === j.printerId)
      assert.equal(p.shopId, j.shopId, `${j.id}`)
    }
  })
})
