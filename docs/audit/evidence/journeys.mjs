// Browser-driven end-to-end simulations A–H against the production build (port 3001).
// One browser context = one shared localStorage dataset, as in the real prototype.
import { launch, newPage, go, click, has, bodyText, check, note, results, consoleIssues, sleep, shot, statusText } from './lib.mjs'
import { writeFileSync } from 'node:fs'

const ONLY = process.env.ONLY || 'ABCDEFGH'
const PHONE = '+254 712 345 678'
const browser = await launch()
const { ctx, page } = await newPage(browser, { width: 1366, height: 900 }, 'journey')

const stageIndex = async () => {
  const t = await bodyText(page)
  const m = t.match(/current stage\s*·\s*(\d)\s*of\s*6/i)
  return m ? Number(m[1]) : null
}
const open = async (role, jobId, uid) => { await go(page, `/${role}/jobs/${jobId}?demoUserId=${uid}`); return bodyText(page) }
const actOn = async (label, role, jobId, uid, settle = 1200) => {
  await open(role, jobId, uid)
  const r = await click(page, label, { settle })
  check(`act.${role}.${label}`, r.ok, r.ok ? `toast="${r.status.toast}" error="${r.status.error}"` : r.reason)
  return r
}
const payFor = async (label, jobId) => {
  await open('buyer', jobId, 'buyer-2')
  const phone = page.locator(`#payment-phone-${jobId}`)
  if (await phone.count()) await phone.fill(PHONE)
  const r = await click(page, label, { settle: 1300 })
  check(`act.buyer.${label}`, r.ok, r.ok ? `toast="${r.status.toast}" error="${r.status.error}"` : r.reason)
  return r
}
const consistent = async (jobId, expected, label) => {
  const idx = {}
  for (const [role, uid] of [['buyer', 'buyer-2'], ['manager', 'user-m2'], ['admin', 'user-admin']]) {
    await open(role, jobId, uid)
    idx[role] = await stageIndex()
  }
  check(`stage.${label}`, Object.values(idx).every((v) => v === expected), `stage index buyer/manager/admin=${JSON.stringify(idx)} expected=${expected}`)
}
// Newest job created by buyer-2 in this session (form does not navigate to /jobs/...).
const latestNewJob = async () => {
  await go(page, '/buyer/jobs?demoUserId=buyer-2')
  const html = await page.content()
  const ids = [...html.matchAll(/job-new-(\d+)/g)].map((m) => Number(m[1]))
  return ids.length ? `job-new-${Math.max(...ids)}` : null
}
const createRequest = async (qty, loc) => {
  await go(page, '/buyer/quotes/new?demoUserId=buyer-2')
  await page.fill('#quantity', String(qty))
  await page.fill('#location', loc)
  await page.selectOption('#size', 'A5')
  await page.selectOption('#manager', 'manager-2')
  await page.getByRole('button', { name: 'Send quote request' }).click()
  await page.waitForURL(/\/buyer\/jobs\/job-new-\d+/, { timeout: 15000 }).catch(() => {})
  await sleep(800)
  const m = page.url().match(/\/jobs\/(job-new-\d+)/)
  return m ? m[1] : null
}
const sendQuote = async (jobId, total) => {
  await open('manager', jobId, 'user-m2')
  await click(page, 'Prepare and send quote', { settle: 1400 })
  await click(page, 'Save internal selection', { settle: 800 })
  await page.fill('#buyer-total', String(total))
  const r = await click(page, 'Prepare and send quotation', { settle: 1300 })
  check(`quote.sent.${jobId}`, r.ok, `toast="${r.status.toast}" err="${r.status.error}"`)
}
const acceptAndUpload = async (jobId, fileName) => {
  await open('buyer', jobId, 'buyer-2')
  const acc = await click(page, 'Accept quotation', { settle: 1200 })
  check(`quote.accepted.${jobId}`, acc.ok, `toast="${acc.status.toast}"`)
  await open('buyer', jobId, 'buyer-2')
  await page.setInputFiles('input[type=file]', { name: fileName, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 simulated') })
  await sleep(1300)
}
const assignPrinter = async (jobId, shopValue = 'shop-1') => {
  await open('manager', jobId, 'user-m2')
  const sel = page.locator(`#shop-pick-${jobId}`)
  if (!(await sel.count())) { check(`assign.${jobId}`, false, 'shop picker not found'); return }
  await sel.selectOption(shopValue)
  const save = await click(page, 'Save production partner', { settle: 1300 })
  check(`assign.save.${jobId}`, save.ok, `shop=${shopValue} toast="${save.status.toast}" err="${save.status.error}"`)
  await open('manager', jobId, 'user-m2')
  const r = await click(page, 'Assign a print partner', { settle: 1400 })
  check(`assign.send.${jobId}`, r.ok && /Assignment sent|sent/i.test(r.status.toast), `toast="${r.status.toast}" err="${r.status.error}"`)
}

// Advance a new job to payment confirmed (stage 4) through the normal path.
async function toPaymentConfirmed(jobId, total) {
  await sendQuote(jobId, total)
  await acceptAndUpload(jobId, 'artwork-v1.pdf')
  await actOn('Approve artwork', 'manager', jobId, 'user-m2')
  await payFor('Pay by simulated M-Pesa', jobId)
  await actOn('Simulate verified payment callback', 'admin', jobId, 'user-admin')
}

// ===== A: successful end-to-end =====
let jobA = null
if (ONLY.includes('A')) {
  console.log('\n===== A: Successful customer journey =====')
  jobA = await createRequest(1200, 'Kilimani, Nairobi')
  check('A.request.created', !!jobA, jobA)
  if (jobA) {
    await consistent(jobA, 1, 'A-request')
    await shot(page, 'A-01-buyer-request-list')
    await toPaymentConfirmed(jobA, 15000)
    await consistent(jobA, 4, 'A-payment-confirmed')
    await assignPrinter(jobA, 'shop-1')
    await actOn('Accept production assignment', 'printer', jobA, 'user-p1')
    await actOn('Record production progress', 'printer', jobA, 'user-p1')
    await actOn('Record finishing progress', 'printer', jobA, 'user-p1')
    await actOn('Complete production and submit for quality check', 'printer', jobA, 'user-p1')
    await consistent(jobA, 5, 'A-quality-check')
    await actOn('Approve quality check', 'manager', jobA, 'user-m2')
    await consistent(jobA, 6, 'A-quality-passed')
    await actOn('Record dispatch', 'manager', jobA, 'user-m2')
    await actOn('Confirm I received this order', 'buyer', jobA, 'buyer-2')
    await open('buyer', jobA, 'buyer-2')
    await shot(page, 'A-02-buyer-completed')
    check('A.buyer.completed', /Delivered · order complete|Receipt confirmed/.test(await bodyText(page)), 'buyer completed')
    await open('manager', jobA, 'user-m2')
    check('A.manager.completed', /Delivered · order complete|Receipt confirmed/.test(await bodyText(page)), 'manager completed')
  }
}

// ===== B: failed payment, blocked production, retry =====
if (ONLY.includes('B')) {
  console.log('\n===== B: Failed payment =====')
  const jobB = await createRequest(300, 'Westlands, Nairobi')
  check('B.request.created', !!jobB, jobB)
  if (jobB) {
    await sendQuote(jobB, 9800)
    await acceptAndUpload(jobB, 'flyer.pdf')
    await actOn('Approve artwork', 'manager', jobB, 'user-m2')
    await payFor('Pay by simulated M-Pesa', jobB)
    await actOn('Resolve as failed', 'admin', jobB, 'user-admin')
    await open('buyer', jobB, 'buyer-2')
    await shot(page, 'B-01-buyer-payment-failed')
    const bt = await bodyText(page)
    check('B.buyer.failureCopy', /failed|did not complete|not confirmed|could not/i.test(bt), 'buyer failure copy')
    check('B.buyer.retryAvailable', await has(page, 'Retry simulated M-Pesa'), 'Retry button')
    await open('manager', jobB, 'user-m2')
    await shot(page, 'B-02-manager-payment-failed')
    check('B.production.assignBlocked', !(await has(page, 'Assign a print partner')) && !(await page.locator(`#shop-pick-${jobB}`).count()), 'no assignment control while payment failed')
    await consistent(jobB, 3, 'B-failed')
    await payFor('Retry simulated M-Pesa', jobB)
    await actOn('Simulate verified payment callback', 'admin', jobB, 'user-admin')
    await consistent(jobB, 4, 'B-retry-confirmed')
  }
}

// ===== C: artwork correction loop =====
if (ONLY.includes('C')) {
  console.log('\n===== C: Artwork correction =====')
  const jobC = await createRequest(800, 'Karen, Nairobi')
  check('C.request.created', !!jobC, jobC)
  if (jobC) {
    await sendQuote(jobC, 12400)
    await acceptAndUpload(jobC, 'banner-v1.pdf')
    await actOn('Request corrections', 'manager', jobC, 'user-m2')
    await open('buyer', jobC, 'buyer-2')
    await shot(page, 'C-01-buyer-correction')
    const bc = await bodyText(page)
    check('C.buyer.correctionState', /Changes requested/.test(bc), 'buyer sees Changes requested')
    await open('manager', jobC, 'user-m2')
    check('C.manager.noApproveWhileChangesRequested', !(await has(page, 'Approve artwork')), `approve visible=${await has(page, 'Approve artwork')} (expected hidden until resubmission)`)
    await open('buyer', jobC, 'buyer-2')
    await page.setInputFiles('input[type=file]', { name: 'banner-v2.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF v2') })
    await sleep(1300)
    await open('manager', jobC, 'user-m2')
    await shot(page, 'C-02-manager-reviews-v2')
    const mc = await bodyText(page)
    check('C.history.bothVersions', /banner-v1/.test(mc) && /banner-v2/.test(mc), 'version history shows v1 and v2')
    await actOn('Approve artwork', 'manager', jobC, 'user-m2')
    await consistent(jobC, 3, 'C-approved-still-payment-stage-3')
  }
}

// ===== D (+E,F,G on same job): printer decline → reassign → delay → QC fail → failed delivery =====
let jobD = null
if (/[DEFG]/.test(ONLY)) {
  console.log('\n===== D: Printer decline and reassignment =====')
  jobD = await createRequest(500, 'Ruiru, Kiambu')
  check('D.request.created', !!jobD, jobD)
  if (jobD) {
    await toPaymentConfirmed(jobD, 7600)
    await assignPrinter(jobD, 'shop-1')
    await open('printer', jobD, 'user-p1')
    await page.locator(`#decline-${jobD}`).fill('Requested stock is unavailable this week.')
    const dec = await click(page, 'Decline assignment with reason', { settle: 1300 })
    check('D.printer.declines', dec.ok, `toast="${dec.status.toast}" err="${dec.status.error}"`)
    await open('buyer', jobD, 'buyer-2')
    await shot(page, 'D-01-buyer-after-decline')
    const bd = await bodyText(page)
    check('D.buyer.noShopOrPrinterIdentity', !/Paper & Press|Eliud Maina|Eastline|Salma Noor/.test(bd), 'buyer view after decline has no shop/printer names')
    await open('manager', jobD, 'user-m2')
    await shot(page, 'D-02-manager-after-decline')
    const r = await click(page, 'Select another print partner', { settle: 1300 })
    check('D.manager.reassign', r.ok, `toast="${r.status.toast}" err="${r.status.error}"`)
    await open('manager', jobD, 'user-m2')
    note('D.manager.reassignPartnerPicker', 'reassign action has no partner picker in UI; replacement fixed by code (service harness S2)')
    await open('printer', jobD, 'user-p2')
    await shot(page, 'D-03-replacement-printer-ticket')
    check('D.replacementPrinter.ticket', await has(page, 'Accept production assignment'), 'user-p2 can accept')
    await actOn('Accept production assignment', 'printer', jobD, 'user-p2')
    await actOn('Record production progress', 'printer', jobD, 'user-p2')
  }
}
if (jobD && /E/.test(ONLY)) {
  console.log('\n===== E: Production delay =====')
  await actOn('Report a production delay', 'printer', jobD, 'user-p2')
  await open('buyer', jobD, 'buyer-2')
  await shot(page, 'E-01-buyer-delay')
  const be = await bodyText(page)
  check('E.buyer.softenedDelay', /coordinating an updated production plan|coordinating/i.test(be), 'buyer delay message')
  check('E.buyer.notComplete', !/order complete/.test(be), 'not complete')
  await actOn('Confirm revised production plan', 'manager', jobD, 'user-m2')
  await actOn('Record finishing progress', 'printer', jobD, 'user-p2')
  await actOn('Complete production and submit for quality check', 'printer', jobD, 'user-p2')
}
if (jobD && /F/.test(ONLY)) {
  console.log('\n===== F: Quality failure =====')
  await actOn('Record a quality issue', 'manager', jobD, 'user-m2')
  await open('buyer', jobD, 'buyer-2')
  await shot(page, 'F-01-buyer-qc-failed')
  check('F.buyer.blockedMessage', /corrective|Delivery is blocked|rework/i.test(await bodyText(page)), 'buyer sees corrective copy')
  await open('manager', jobD, 'user-m2')
  check('F.manager.noDispatchWhileFailed', !(await has(page, 'Record dispatch')), 'no dispatch while QC failed')
  await actOn('Arrange corrective rework', 'manager', jobD, 'user-m2')
  await actOn('Complete corrective run', 'printer', jobD, 'user-p2')
  await actOn('Approve quality check', 'manager', jobD, 'user-m2')
}
if (jobD && /G/.test(ONLY)) {
  console.log('\n===== G: Failed delivery =====')
  await actOn('Record dispatch', 'manager', jobD, 'user-m2')
  await actOn('Record unsuccessful handover', 'manager', jobD, 'user-m2')
  await open('buyer', jobD, 'buyer-2')
  await shot(page, 'G-01-buyer-delivery-failed')
  check('G.buyer.rescheduleCopy', /reschedul/i.test(await bodyText(page)), 'buyer sees reschedule copy')
  await actOn('Reschedule delivery', 'manager', jobD, 'user-m2')
  await open('manager', jobD, 'user-m2')
  if (await has(page, 'Record dispatch')) await actOn('Record dispatch', 'manager', jobD, 'user-m2')
  await open('buyer', jobD, 'buyer-2')
  check('G.buyer.notCompleteBeforeReceipt', !/order complete/.test(await bodyText(page)), 'not complete before receipt')
  await actOn('Confirm I received this order', 'buyer', jobD, 'buyer-2')
  await open('buyer', jobD, 'buyer-2')
  await shot(page, 'G-02-buyer-completed')
  check('G.buyer.completed', /Delivered · order complete|Receipt confirmed/.test(await bodyText(page)), 'completed after receipt')
}

// ===== H: role privacy on job A (fall back to job-18 if A not run) =====
if (ONLY.includes('H')) {
  console.log('\n===== H: Role privacy =====')
  const target = jobA || 'job-18'
  const views = {}
  for (const [role, path] of [['buyer', `/buyer/jobs/${target}?demoUserId=buyer-2`], ['manager', `/manager/jobs/${target}?demoUserId=user-m2`], ['printer', `/printer/jobs/${target}?demoUserId=user-p1`], ['admin', `/admin/jobs/${target}?demoUserId=user-admin`]]) {
    await go(page, path)
    await shot(page, `H-${role}-${target}`)
    views[role] = await bodyText(page)
  }
  const probes = {
    'shop name': /Paper & Press Studio|Eastline Printworks/,
    'printer name': /Eliud Maina|Salma Noor/,
    'buyer phone': /\+254 711 234 5601/,
    'internal economics': /Production cost|Manager markup|Printy fee/,
    'raw next action label': /Action owner/,
  }
  for (const [label, rx] of Object.entries(probes)) {
    note(`H.matrix.${label}`, `visible to: ${Object.keys(views).filter((r) => rx.test(views[r])).join(', ') || 'nobody'} (job ${target})`)
  }
  check('H.buyer.noShopOrPrinter', !probes['shop name'].test(views.buyer) && !probes['printer name'].test(views.buyer), 'buyer view hides shop/printer')
  check('H.buyer.noInternalEconomics', !probes['internal economics'].test(views.buyer), 'buyer hides internal economics')
  check('H.printer.noInternalEconomics', !probes['internal economics'].test(views.printer), 'printer hides internal economics')
  check('H.printer.noBuyerPhone', !/\+254 711 234 5601/.test(views.printer), 'printer hides buyer phone')
  await go(page, `/buyer/jobs/${target}?demoUserId=buyer-2`)
  const ls = await page.evaluate(() => localStorage.getItem('printy-prototype-state-v1') || '')
  check('H.storage.buyerBrowserHasNoInternalEconomics', !/productionCost|managerMarkup|printyFee/.test(ls), `productionCost=${/productionCost/.test(ls)} printyFee=${/printyFee/.test(ls)} size=${ls.length} (storage is shared by all roles in one browser)`)
}

writeFileSync('/tmp/audit-tools/results.json', JSON.stringify({ results, consoleIssues }, null, 2))
await ctx.close()
await browser.close()
const pass = results.filter((r) => r.pass === true).length
const fail = results.filter((r) => r.pass === false).length
console.log(`\nSUMMARY pass=${pass} fail=${fail} notes=${results.filter((r) => r.pass === null).length} consoleIssues=${consoleIssues.length}`)
