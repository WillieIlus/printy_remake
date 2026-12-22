import type { Artwork, Dataset, Job, Payment, Role } from '~/types/domain'
import { canActOnJob, resolveActor, type Actor } from './access.ts'
import { DomainError } from './errors.ts'

const now = () => new Date().toISOString()
// Printer assignment history: the current printer is the last entry. Earlier printers are never removed.
const recordAssignment = (job: Job, state: 'assigned' | 'declined') => {
  const history = (job.assignmentHistory ??= [])
  const last = history.at(-1)
  if (state === 'declined' && last && last.printerId === job.printerId) { last.state = 'declined'; last.at = now(); return }
  history.push({ printerId: job.printerId as string, shopId: job.shopId, state, at: now() })
}
const addEvent = (job: Job, title: string, description: string, actor: string) => {
  job.timeline.push({ id: `${job.id}-event-${Date.now()}`, stage: job.stage, title, description, actor, at: now() })
  job.updatedAt = now()
}
const stage = (job: Job, value: Job['stage'], label: string, owner: string, action: string) => {
  job.stage = value; job.status = label; job.actionOwner = owner; job.nextAction = action
}
const notice = (data: Dataset, job: Job, title: string, message: string, role: Role = 'buyer') => {
  data.notifications.unshift({ id: `notification-${Date.now()}`, userId: role === 'buyer' ? job.buyerId : role === 'manager' ? job.managerId : job.printerId || job.managerId, jobId: job.id, type: title.toLowerCase().replaceAll(' ', '_'), title, message, at: now(), read: false })
}

export interface ActionPayload { total?: number; note?: string; phone?: string; fileName?: string; fileSize?: number; artworkVersion?: number; printerId?: string }
const MAX_ARTWORK_BYTES = 50 * 1024 * 1024
// Size text for the version history. The prototype keeps metadata only, never the file contents.
function formatFileSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}
const SUPPORTED_ARTWORK = /\.(pdf|ai|eps|png|jpe?g)$/i
// Newest artwork version for a job (versions are append-only; the highest number is the current one).
const currentArtwork = (data: Dataset, job: Job): Artwork | undefined => data.artwork.filter(file => file.jobId === job.id).sort((a, b) => b.version - a.version)[0]
// Most recent quality inspection record for a job, by timestamp.
const latestQualityCheck = (data: Dataset, job: Job) => data.qualityChecks.filter(check => check.jobId === job.id).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0]
// A delivery has been dispatched only if the delivery record holds a dispatch timestamp.
const hasDispatchRecord = (data: Dataset, job: Job) => Boolean(data.deliveries.find(item => item.jobId === job.id)?.dispatchAt)
// Updates the latest payment attempt in place; earlier attempts are kept as history.
// Each outcome is appended to the attempt's trail, so an earlier outcome (e.g. a timeout) survives a later one (e.g. a failure).
// `state` remains the latest outcome. Attempts without a trail are read as one outcome: their current state.
const setLastAttempt = (payment: Payment, state: string) => { const last = payment.attempts.at(-1); if (!last) { payment.attempts.push({ attempt: 1, state, at: now() }); return }; last.outcomes = [...(last.outcomes ?? [{ state: last.state, at: last.at }]), { state, at: now() }]; last.state = state }
// The browser-selected file name is preserved; only supported artwork types are accepted.
function resolveFileName(name: string | undefined, version: number): string {
  if (!name) return `print-artwork-v${version}.pdf`
  const clean = name.replace(/[\\/]/g, '').trim().slice(0, 120)
  if (!SUPPORTED_ARTWORK.test(clean)) throw new DomainError('Choose a PDF, AI, EPS, PNG or JPG file for artwork.')
  return clean
}

// Role allowlist per action. Checked before any branch runs, so a rejected call cannot reach a mutation.
// The per-branch role checks below remain as a second line of defence.
export const ROLE_ACTIONS: Record<Role, readonly string[]> = {
  buyer: ['accept_quote', 'request_revision', 'reject_quote', 'upload_artwork', 'initiate_payment', 'confirm_receipt', 'request_cancellation_review', 'cancel_request'],
  manager: ['revise_quote', 'request_artwork_changes', 'approve_artwork', 'assign_printer', 'reassign_printer', 'resolve_delay', 'start_rework', 'quality_fail', 'quality_pass', 'dispatch_delivery', 'fail_delivery', 'record_delivery_failure', 'reschedule_delivery', 'review_cancellation'],
  printer: ['accept_assignment', 'reject_assignment', 'production_update', 'report_delay'],
  // Admin is oversight of the simulated payment provider only. Admin cannot run quality, dispatch, or quote actions.
  admin: ['confirm_payment', 'timeout_payment', 'fail_payment'],
}

export async function simulateAction(data: Dataset, userId: string | null, jobId: string, action: string, payload?: ActionPayload): Promise<string> {
  await new Promise(resolve => setTimeout(resolve, 420))
  // Identity comes from the signed-in session, never from the caller's claimed role.
  const account = resolveActor(data, userId)
  if (!account) throw new DomainError('Sign in to continue.')
  const job = data.jobs.find(item => item.id === jobId)
  // Same message for "missing" and "not yours", so job ids cannot be probed.
  if (!job || !canActOnJob(account, job)) throw new DomainError('This job is not available to your account.')
  if (!ROLE_ACTIONS[account.role].includes(action)) throw new DomainError('That action is not available for your account.')
  const role = account.role
  const actor = account.name
  if (job.status.startsWith('Cancellation review requested') && action !== 'review_cancellation') throw new DomainError('This job is paused for manager review. No cancellation or refund has been assumed.')
  const fail: (reason: string) => never = (reason: string): never => { throw new DomainError(reason) }
  if (role === 'printer' && action === 'message') fail('Printers communicate with the manager in this prototype, not directly with the buyer.')
  switch (action) {
    case 'accept_quote': {
      if (role !== 'buyer' || job.stage !== 'Quote') fail('Only the buyer can accept an open quotation.')
      const acceptedQuote = data.quotes.find(item => item.id === job.quoteId)
      if (!acceptedQuote || acceptedQuote.status !== 'quote_sent' || acceptedQuote.total <= 0) throw new DomainError('A manager-submitted quotation is required before you can accept.')
      acceptedQuote.status = 'accepted'
      stage(job, 'Artwork', 'Quote accepted · artwork needed', 'Buyer', 'Submit artwork for review')
      addEvent(job, 'Quotation accepted', 'You accepted the current buyer-facing quotation.', actor); notice(data, job, 'Quote accepted', 'The buyer accepted the quotation.', 'manager'); return 'Quotation accepted. Next, submit artwork for review.'
    }
    case 'request_revision':
      if (role !== 'buyer' || job.stage !== 'Quote') fail('This quotation cannot be revised now.')
      const revisionQuote = data.quotes.find(item => item.id === job.quoteId); if (!revisionQuote || revisionQuote.status !== 'quote_sent') throw new DomainError('Only a submitted quote can be returned for revision.')
      revisionQuote.status = 'revision_requested'; job.status = 'Revision requested'; job.detailState = 'revision_requested'; job.actionOwner = 'Manager'; job.nextAction = 'Send a revised quotation'
      addEvent(job, 'Revision requested', 'The buyer asked the manager to revisit the quotation.', actor); notice(data, job, 'Quote revision requested', 'A buyer has requested a quotation change.', 'manager'); return 'Your manager has been asked to revise the quote.'
    case 'revise_quote': {
      if (role !== 'manager' || job.stage !== 'Quote') fail('This quote is not available to revise.')
      const blockingPayment = data.payments.find(item => item.jobId === job.id && ['confirmed', 'pending', 'timed_out'].includes(item.state))
      if (blockingPayment?.state === 'confirmed') fail('A payment is already confirmed for this job, so the quotation cannot be revised.')
      if (blockingPayment) fail('A payment is awaiting confirmation or review, so the quotation cannot be revised until its outcome is resolved.')
      const quote = data.quotes.find(item => item.id === job.quoteId)!
      if (!quote.internal.shopId) fail('Select a suitable production partner before preparing this quotation.')
      if (payload?.total !== undefined && (!Number.isFinite(payload.total) || payload.total < 1)) fail('Enter a positive buyer-facing quotation total.')
      quote.revision += 1; quote.total = payload?.total || quote.total || 18600; quote.history.push({ revision: quote.revision, total: quote.total, createdAt: now(), note: 'Demonstration revision prepared by the manager' }); quote.lineItems = [{ label: `${data.products.find(item=>item.id===job.productId)?.name || 'Print order'} · ${job.quantity.toLocaleString()} copies`, quantity: job.quantity, total: quote.total }]; quote.internal.productionCost = Math.round(quote.total * .62); quote.internal.managerMarkup = Math.round(quote.total * .20); quote.internal.printyFee = Math.round(quote.total * .04)
      quote.status = 'quote_sent'; job.detailState = 'quote_sent'; job.status = 'Quotation sent · awaiting buyer'; job.actionOwner = 'Buyer'; job.nextAction = 'Review the quotation'; const existingPayment = data.payments.find(item => item.jobId === job.id); if (existingPayment) { existingPayment.amount = quote.total; existingPayment.state = 'not_started'; existingPayment.reference = null } else data.payments.unshift({ id: `pay-${job.id}`, jobId: job.id, buyerId: job.buyerId, amount: quote.total, method: 'M-Pesa (simulated)', state: 'not_started', reference: null, createdAt: now(), attempts: [] }); addEvent(job, 'Quotation revised', `Revision ${quote.revision} sent for buyer review.`, actor); notice(data, job, 'Quote revised', 'A revised quotation is ready to review.'); return 'Revised quotation sent to the buyer.'
    }
    case 'reject_quote':
      if (role !== 'buyer' || job.stage !== 'Quote') fail('This quotation cannot be rejected now.')
      const declinedQuote = data.quotes.find(item => item.id === job.quoteId); if (!declinedQuote || declinedQuote.status !== 'quote_sent') throw new DomainError('Only a submitted quotation can be declined.')
      declinedQuote.status = 'declined'; job.status = 'Quotation declined'; job.actionOwner = 'None'; job.nextAction = 'No action required'; addEvent(job, 'Quotation declined', 'The buyer declined the quotation.', actor); return 'Quotation declined.'
    case 'upload_artwork': {
      if (role !== 'buyer' || job.stage !== 'Artwork') fail('Artwork upload is not available at this stage.')
      const current = currentArtwork(data, job)
      if (current && current.reviewState !== 'changes_requested') fail('Your artwork is already awaiting manager review. A corrected version can be uploaded only after corrections are requested.')
      const versions = (current?.version ?? 0) + 1
      const storedName = resolveFileName(payload?.fileName, versions)
      const fileSize = payload?.fileSize
      if (fileSize !== undefined && (!Number.isFinite(fileSize) || fileSize <= 0)) fail('The selected file is empty.')
      if (fileSize !== undefined && fileSize > MAX_ARTWORK_BYTES) fail('Artwork files must be 50 MB or smaller.')
      data.artwork.unshift({ id: `art-${job.id}-${versions}`, jobId: job.id, fileName: storedName, fileType: storedName.split('.').pop()!.toUpperCase(), size: fileSize === undefined ? 'Size not recorded' : formatFileSize(fileSize), version: versions, uploadedAt: now(), uploadedBy: actor, reviewState: 'under_review', reviewNote: 'Received; awaiting manager review.', demoFile: true })
      job.status = 'Artwork uploaded · under review'; job.detailState = 'under_review'; job.actionOwner = 'Manager'; job.nextAction = 'Review artwork'; addEvent(job, `Artwork version ${versions} submitted`, 'A simulated file record was added; no file was uploaded to a server.', actor); notice(data, job, 'Artwork submitted', 'Artwork is ready for manager review.', 'manager'); return 'Artwork added to the version history for review.'
    }
    case 'request_artwork_changes': {
      if (role !== 'manager' || job.stage !== 'Artwork') fail('Artwork is not awaiting manager review.')
      const file = currentArtwork(data, job)
      if (!file) fail('Upload an artwork version before requesting corrections.')
      if (file.reviewState !== 'under_review') fail('Corrections can only be requested for artwork that is awaiting review.')
      if (payload?.artworkVersion !== undefined && payload.artworkVersion !== file.version) fail(`Version ${payload.artworkVersion} is out of date. The newest version is v${file.version}; review that version before requesting changes.`)
      if (file) { file.reviewState = 'changes_requested'; file.reviewNote = 'Please add 3 mm bleed and embed the fonts, then upload a corrected version.' }
      job.status = 'Artwork changes requested'; job.detailState = 'changes_requested'; job.actionOwner = 'Buyer'; job.nextAction = 'Upload corrected artwork'; job.exception = true; addEvent(job, 'Corrections requested', 'Manager requested 3 mm bleed and embedded fonts.', actor); notice(data, job, 'Artwork changes requested', 'Your manager left notes on your artwork.'); return 'Correction notes sent to the buyer.'
    }
    case 'approve_artwork': {
      if (role !== 'manager') fail('Only the Printy manager can approve artwork for this job.')
      if (job.stage !== 'Artwork') fail('Artwork approval is not open for this job yet. It opens after the quotation is accepted and artwork is submitted.')
      const file = currentArtwork(data, job)
      if (!file) throw new DomainError('There is no artwork to approve yet. Ask the buyer to upload an artwork file first.')
      if (payload?.artworkVersion !== undefined && payload.artworkVersion !== file.version) fail(`Version ${payload.artworkVersion} is out of date. The newest version is v${file.version}; review that version before approving.`)
      if (file.reviewState === 'changes_requested') fail('Corrections are still outstanding. Approval is available only after the buyer uploads a corrected version.')
      if (file.reviewState !== 'under_review') fail('This artwork version is not awaiting review.')
      file.reviewState = 'approved'; file.reviewNote = 'Approved for production preparation.'
      const approvedQuote = data.quotes.find(item => item.id === job.quoteId); if (approvedQuote && approvedQuote.total > 0 && !data.payments.some(item => item.jobId === job.id)) data.payments.unshift({ id: `pay-${job.id}`, jobId: job.id, buyerId: job.buyerId, amount: approvedQuote.total, method: 'M-Pesa (simulated)', state: 'not_started', reference: null, createdAt: now(), attempts: [] })
      stage(job, 'Payment', 'Artwork approved · payment ready', 'Buyer', 'Review and pay the approved amount')
      job.detailState = 'approved'; job.exception = false; addEvent(job, 'Artwork approved', 'Manager approved this version. Payment is now available.', actor); notice(data, job, 'Artwork approved', 'You can now continue to the simulated payment.'); return 'Artwork approved. The payment stage is now available.'
    }
    case 'initiate_payment': {
      if (data.payments.some(item => item.jobId === job.id && item.state === 'confirmed')) fail('This payment is already confirmed. No new payment request is needed.')
      if (role !== 'buyer' || job.stage !== 'Payment') fail('Payment is only available after artwork approval.')
      const approvedArtwork = currentArtwork(data, job); if (approvedArtwork?.reviewState !== 'approved') fail('The manager must approve an artwork version before payment becomes available.')
      const payment = data.payments.find(item => item.jobId === job.id)
      if (!payment) throw new DomainError('The payment amount is not ready yet. Your manager needs to confirm the quotation total before you can pay.')
      if (payment.state === 'pending' || payment.state === 'timed_out') fail('A payment is awaiting confirmation or review. Do not start another attempt until its outcome is resolved.')
      if (!['not_started', 'failed'].includes(payment.state)) fail('A payment cannot be started from its current state.')
      const payerPhone = payload?.phone || data.buyers.find(item => item.id === job.buyerId)?.phone || ''
      if (!/^2547\d{8}$/.test(payerPhone.replace(/\D/g,''))) fail('Enter a valid Kenyan mobile number in +254 7XX XXX XXX format.')
      payment.payerPhone = payerPhone
      payment.state = 'pending'; payment.createdAt = now(); payment.reference = null; payment.attempts.push({ attempt: payment.attempts.length + 1, state: 'awaiting confirmation', at: now() })
      job.status = 'Payment awaiting confirmation'; job.detailState = 'pending'; job.exception = false; job.actionOwner = 'Buyer'; job.nextAction = 'Wait for M-Pesa confirmation'; addEvent(job, 'Payment request sent', 'Simulated M-Pesa request sent; this is not confirmation of payment.', actor); return 'Payment request sent. Waiting for confirmation; do not retry yet.'
    }
    case 'confirm_payment': {
      if (data.payments.some(item => item.jobId === job.id && item.state === 'confirmed')) fail('This payment is already confirmed. The duplicate confirmation was ignored; no second payment event was recorded.')
      if (role !== 'admin' || job.stage !== 'Payment') fail('Only the demo admin can simulate a payment-provider confirmation callback, and only while payment is pending.')
      const payment = data.payments.find(item => item.jobId === job.id); const approvedQuote = data.quotes.find(item => item.id === job.quoteId)
      if (!payment || !['pending','timed_out'].includes(payment.state)) throw new DomainError('Only a pending or unresolved timed-out payment can be confirmed in this demo.')
      if (!approvedQuote || payment.amount !== approvedQuote.total) fail('Payment amount does not match the approved buyer quotation. Keep this job out of production.')
      payment.state = 'confirmed'; payment.reference = `DEMO-${Math.floor(100000 + Math.random() * 899999)}`; setLastAttempt(payment, 'confirmed')
      job.exception = false; stage(job, 'Production', 'Payment confirmed · production setup', 'Manager', 'Assign a production partner'); job.detailState = 'not_started'
      addEvent(job, 'Payment confirmed', 'Confirmation simulated; no real money moved.', actor); notice(data, job, 'Payment confirmed', 'The order is ready for production coordination.', 'manager'); return 'Payment marked confirmed in the local demo. No transaction occurred.'
    }
    case 'timeout_payment': {
      if (role !== 'admin') fail('Only the demo admin can simulate a payment-provider timeout.')
      const payment = data.payments.find(item => item.jobId === job.id)
      if (!payment || payment.state !== 'pending') throw new DomainError('Only an awaiting payment request can time out.')
      payment.state = 'timed_out'; setLastAttempt(payment, 'timed_out'); job.status = 'Payment response timed out · outcome review'; job.detailState = 'timed_out'; job.actionOwner = 'Manager'; job.nextAction = 'Check transaction outcome before another attempt'; job.exception = true; addEvent(job, 'Payment response timed out', 'No verified result was received. Do not assume success or failure; review before retry.', actor); notice(data, job, 'Payment outcome needs review', 'The attempt timed out without a verified result. Do not retry blindly.', 'manager'); notice(data, job, 'Payment still being checked', 'The M-Pesa result is not verified. Do not retry while your manager reviews it.'); return 'Payment timed out and remains unresolved; no production was started.'
    }
    case 'fail_payment': {
      if (role !== 'admin') fail('Only the demo admin can simulate a payment-provider failure callback.')
      const payment = data.payments.find(item => item.jobId === job.id)
      if (payment?.state === 'confirmed') fail('A confirmed payment cannot be marked as failed. The confirmed payment is kept.')
      if (!payment || !['pending','timed_out'].includes(payment.state)) throw new DomainError('There is no pending or unresolved attempt to fail.')
      payment.state = 'failed'; setLastAttempt(payment, 'failed'); job.status = 'Payment failed · retry available'; job.detailState = 'failed'; job.exception = true; job.actionOwner = 'Buyer'; job.nextAction = 'Retry payment'; addEvent(job, 'Payment not completed', 'Simulated payment attempt failed. No production has started.', actor); notice(data, job, 'Payment failed', 'The payment attempt did not complete. You can retry.'); return 'Simulated payment failure recorded. Production remains blocked.'
    }
    case 'assign_printer':
      if (role !== 'manager' || job.stage !== 'Production') fail('Printer assignment is not available now.')
      if (job.printerId) fail('A production partner is already assigned to this job.')
      if (data.payments.find(item => item.jobId === job.id)?.state !== 'confirmed') fail('Production cannot be assigned before payment is confirmed.')
      const selectedQuote = data.quotes.find(item => item.id === job.quoteId); const chosenShopId = selectedQuote?.internal.shopId || job.shopId
      if (!chosenShopId || !data.printShops.some(shop => shop.id === chosenShopId)) throw new DomainError('Select a suitable production partner before sending an assignment; no printer is assigned automatically.')
      const assignedPrinter = data.printers.find(item => item.shopId === chosenShopId)
      if (!assignedPrinter) throw new DomainError('The selected shop has no available production account in this demo.')
      job.shopId = chosenShopId; job.printerId = assignedPrinter.id; recordAssignment(job, 'assigned'); job.status = 'Assignment sent · awaiting printer'; job.detailState = 'assigned'; job.actionOwner = 'Printer'; job.nextAction = 'Accept or decline assignment'; addEvent(job, 'Production assignment sent', 'A fictional production partner was selected by the manager.', actor); notice(data, job, 'New production assignment', 'A production ticket is ready to review.', 'printer'); return 'Assignment sent to a demonstration printer.'
    case 'accept_assignment':
      if (role !== 'printer' || job.stage !== 'Production' || job.detailState !== 'assigned') fail('This assignment is not available to this printer.')
      if (data.payments.find(item => item.jobId === job.id)?.state !== 'confirmed') fail('Production cannot start before payment is confirmed.')
      job.detailState = 'accepted'; job.status = 'Assignment accepted · production queued'; job.actionOwner = 'Printer'; job.nextAction = 'Start printing'; addEvent(job, 'Assignment accepted', 'Printer accepted the production work.', actor); notice(data, job, 'Production accepted', 'The printer accepted the assignment.', 'manager'); notice(data, job, 'Production started', 'Your print order is moving into production.'); return 'Assignment accepted.'
    case 'reject_assignment':
      if (role !== 'printer' || job.stage !== 'Production' || job.detailState !== 'assigned') fail('This assignment cannot be rejected now.')
      const declineNote = payload?.note?.trim(); if (!declineNote) throw new DomainError('Add a short reason so the manager can reassign this work.')
      recordAssignment(job, 'declined'); job.detailState = 'reassignment_required'; job.status = 'Printer declined · reassignment needed'; job.actionOwner = 'Manager'; job.nextAction = 'Select another production partner'; job.exception = true; addEvent(job, 'Assignment declined', declineNote, actor); notice(data, job, 'Printer declined assignment', 'Choose another production partner.', 'manager'); return 'Manager notified. The job remains in Production.'
    case 'reassign_printer': {
      if (role !== 'manager' || job.stage !== 'Production' || job.detailState !== 'reassignment_required') fail('This job does not need reassignment.')
      // The manager names the replacement explicitly. Nothing is selected or ranked automatically.
      const nextPrinter = data.printers.find(item => item.id === payload?.printerId)
      if (!nextPrinter) fail('Choose a production partner for the reassignment. No partner is selected automatically.')
      if (nextPrinter.id === job.printerId) fail('Choose a different production partner. The partner that declined cannot receive the same job again.')
      job.printerId = nextPrinter.id; job.shopId = nextPrinter.shopId; recordAssignment(job, 'assigned'); job.detailState = 'assigned'; job.status = 'New assignment sent'; job.actionOwner = 'Printer'; job.nextAction = 'Accept or decline assignment'; job.exception = false; addEvent(job, 'New production partner selected', 'A second fictional partner received the assignment.', actor); notice(data, job, 'New production assignment', 'A production ticket is ready to review.', 'printer'); return 'New assignment sent; original decline remains in history.'
    }
    case 'production_update':
      if (role !== 'printer' || job.stage !== 'Production') fail('Production progress cannot be updated now.')
      if (data.payments.find(item => item.jobId === job.id)?.state !== 'confirmed') fail('Production progress cannot be recorded before payment is confirmed.')
      if (job.detailState === 'not_started') fail('A production partner must be assigned and accept before progress can be recorded.')
      if (['assigned', 'reassignment_required'].includes(job.detailState)) fail('Accept the production assignment before recording progress.')
      if (job.detailState === 'delayed') fail('Resolve the reported delay with the manager before advancing production.')
      if (job.detailState === 'rework') { stage(job, 'Quality Check', 'Rework complete · reinspection needed', 'Manager', 'Request a quality reinspection'); job.detailState = 'reinspection'; job.exception = true }
      else if (job.detailState === 'finishing') { stage(job, 'Quality Check', 'Production complete · quality check needed', 'Manager', 'Inspect the finished work'); job.detailState = 'pending'; job.exception = false }
      else if (job.detailState === 'printing') { job.detailState = 'finishing'; job.status = 'Finishing in progress'; job.actionOwner = 'Printer'; job.nextAction = 'Complete finishing and submit for inspection' }
      else if (job.detailState === 'accepted') { job.detailState = 'printing'; job.status = 'Printing in progress'; job.actionOwner = 'Printer'; job.nextAction = 'Record printing progress' }
      else { job.detailState = 'printing'; job.status = 'Printing in progress'; job.actionOwner = 'Printer'; job.nextAction = 'Record printing progress' }
      data.productionEvents.unshift({ id: `prod-${Date.now()}`, jobId: job.id, printerId: job.printerId as string, activity: 'Production progress', state: job.detailState, at: now(), note: 'Progress recorded in prototype.' }); addEvent(job, (job.stage as string) === 'Quality Check' ? 'Production completed' : 'Production update', 'Printer recorded a production step.', actor); notice(data, job, (job.stage as string) === 'Quality Check' ? 'Production completed' : 'Production update', (job.stage as string) === 'Quality Check' ? 'The manager will arrange a quality check next.' : 'Your order has a new production update.'); notice(data, job, 'Production activity updated', 'A production ticket was updated.', 'manager'); return 'Production update recorded.'
    case 'report_delay':
      if (role !== 'printer' || job.stage !== 'Production') fail('There is no active production stage to update.')
      job.detailState = 'delayed'; job.status = 'Production delayed · manager coordinating'; job.actionOwner = 'Manager'; job.nextAction = 'Coordinate a revised production plan'; job.exception = true; addEvent(job, 'Production delay reported', 'An issue requires manager coordination before work continues.', actor); notice(data, job, 'Production delay', 'Your manager is coordinating an updated plan.'); notice(data, job, 'Production exception', 'A printer reported a delay; coordinate a revised plan.', 'manager'); return 'Delay recorded and the manager has been notified.'
    case 'resolve_delay':
      if (role !== 'manager' || job.detailState !== 'delayed') fail('No production delay is awaiting resolution.')
      job.detailState = 'printing'; job.status = 'Production resumed'; job.actionOwner = 'Printer'; job.nextAction = 'Record production progress'; job.exception = false; addEvent(job, 'Production plan updated', 'Manager coordinated a revised plan; printer can resume.', actor); return 'The updated plan is visible to the printer.'
    case 'quality_fail':
      if (role !== 'manager' || job.stage !== 'Quality Check' || job.detailState === 'failed') fail('Quality checks are only available at inspection; a failed check must be reworked first.')
      job.detailState = 'failed'; job.status = 'Quality check failed · rework required'; job.actionOwner = 'Manager'; job.nextAction = 'Arrange corrective rework'; job.exception = true; data.qualityChecks.unshift({ id: `qc-${Date.now()}`, jobId: job.id, inspector: actor, result: 'failed', quantityVerified: null, defects: ['Colour variation on sample sheets'], action: 'Correct and resubmit for inspection.', at: now() }); addEvent(job, 'Quality check failed', 'Defects recorded. Delivery is blocked until reinspection passes.', actor); notice(data, job, 'Quality check failed', 'Corrective action is underway.'); return 'Quality failure recorded. Delivery remains blocked.'
    case 'start_rework':
      if (role !== 'manager' || job.stage !== 'Quality Check' || job.detailState !== 'failed') fail('This job is not awaiting quality rework.')
      stage(job, 'Production', 'Corrective rework in progress', 'Printer', 'Complete the corrective run'); job.detailState = 'rework'; addEvent(job, 'Rework arranged', 'Manager requested corrective production before reinspection.', actor); return 'Rework ticket returned to Production; past quality failure is retained.'
    case 'quality_pass':
      if (role !== 'manager' || job.stage !== 'Quality Check') fail('Quality approval is only available during the Quality Check stage.')
      if (job.detailState === 'failed') fail('Quality approval is blocked after a failure; corrective rework and reinspection are required.')
      data.qualityChecks.unshift({ id: `qc-${Date.now()}`, jobId: job.id, inspector: actor, result: 'passed', quantityVerified: job.quantity, defects: [], action: 'Quantity and print quality verified.', at: now() }); stage(job, 'Delivery', 'Quality approved · arrange delivery', 'Manager', 'Arrange dispatch'); job.detailState = 'passed'; job.exception = false; addEvent(job, 'Quality check passed', 'Delivery can now be arranged.', actor); notice(data, job, 'Quality check passed', 'The order has passed inspection; your manager will coordinate delivery.'); return 'Quality approved. Delivery is now available.'
    case 'dispatch_delivery':
      if (role !== 'manager' || job.stage !== 'Delivery' || job.detailState !== 'passed') fail('Dispatch is only available after quality approval and before the first dispatch.')
      if (latestQualityCheck(data, job)?.result !== 'passed') fail('Dispatch needs a passed quality inspection on record. A delivery cannot be dispatched after a failed or missing inspection.')
      job.detailState = 'dispatched'; job.status = 'Dispatched · awaiting handover'; job.actionOwner = 'Buyer'; job.nextAction = 'Confirm receipt'; const delivery = data.deliveries.find(item => item.jobId === job.id); if (delivery) { delivery.state = 'dispatched'; delivery.dispatchAt = now() } else data.deliveries.unshift({ id: `del-${Date.now()}`, jobId: job.id, method: 'Managed courier (demo)', destination: job.deliveryAddress, state: 'dispatched', dispatchAt: now(), receiptConfirmed: false, recipient: null, note: 'Demonstration only.' }); addEvent(job, 'Dispatch recorded', 'Dispatch is not proof of delivery. Waiting for recipient handover.', actor); notice(data, job, 'Order dispatched', 'Your order is on its way; confirm receipt only after handover.'); return 'Dispatch recorded; job is not complete until receipt is confirmed.'
    case 'fail_delivery':
      if (role !== 'manager' || job.stage !== 'Delivery' || job.detailState !== 'dispatched' || !hasDispatchRecord(data, job)) fail('A dispatched delivery must be active before recording a failed handover.')
      job.detailState = 'delivery_failed'; job.status = 'Delivery attempt unsuccessful'; job.actionOwner = 'Manager'; job.nextAction = 'Reschedule handover'; job.exception = true; const d = data.deliveries.find(item => item.jobId === job.id); if (d) d.state = 'delivery_failed'; addEvent(job, 'Delivery attempt unsuccessful', 'The order remains open until a new handover is confirmed.', actor); notice(data, job, 'Delivery needs rescheduling', 'Your manager will coordinate another delivery attempt.'); return 'Delivery issue recorded.'
    case 'record_delivery_failure': {
      if (role !== 'manager' || job.stage !== 'Delivery' || job.detailState !== 'dispatched' || !hasDispatchRecord(data, job)) fail('A dispatched delivery must be active before recording a failed handover.')
      job.detailState = 'delivery_failed'; job.status = 'Delivery attempt unsuccessful'; job.actionOwner = 'Manager'; job.nextAction = 'Reschedule handover'; job.exception = true; const item = data.deliveries.find(value => value.jobId === job.id); if (item) item.state = 'delivery_failed'; addEvent(job, 'Delivery attempt unsuccessful', 'Manager recorded that handover did not complete.', actor); notice(data, job, 'Delivery needs rescheduling', 'The manager is coordinating another handover attempt.'); return 'Failed handover recorded. The order remains open.'
    }
    case 'reschedule_delivery':
      if (role !== 'manager' || job.stage !== 'Delivery' || job.detailState !== 'delivery_failed' || !hasDispatchRecord(data, job)) fail('No failed delivery is awaiting rescheduling.')
      job.detailState = 'dispatched'; job.status = 'Delivery rescheduled · awaiting handover'; job.actionOwner = 'Buyer'; job.nextAction = 'Confirm receipt'; job.exception = false; const deliveryItem = data.deliveries.find(item => item.jobId === job.id); if (deliveryItem) deliveryItem.state = 'dispatched'; addEvent(job, 'Delivery rescheduled', 'A new handover attempt has been arranged.', actor); return 'A new handover attempt is scheduled in the demo.'
    case 'confirm_receipt':
      if (job.detailState === 'completed') fail('This order is already complete; receipt has been recorded.')
      if (role !== 'buyer' || job.stage !== 'Delivery' || job.detailState !== 'dispatched' || !hasDispatchRecord(data, job)) fail('Receipt can only be confirmed after dispatch.')
      job.detailState = 'completed'; job.status = 'Delivered · order complete'; job.actionOwner = 'None'; job.nextAction = 'No action required'; const deliveryDone = data.deliveries.find(item => item.jobId === job.id); if (deliveryDone) { deliveryDone.state = 'completed'; deliveryDone.receiptConfirmed = true; deliveryDone.recipient = actor } addEvent(job, 'Receipt confirmed', 'Buyer confirmed handover; order is complete.', actor); notice(data, job, 'Order completed', 'The buyer confirmed receipt.', 'manager'); return 'Receipt confirmed. This order is complete.'
    case 'request_cancellation_review':
      if (role !== 'buyer' || ['Quote'].includes(job.stage) || job.detailState === 'completed') fail('Use request withdrawal or quote decline before acceptance. A paid/active job needs manager review.')
      job.status = 'Cancellation review requested · job paused'; job.actionOwner = 'Manager'; job.nextAction = 'Review cancellation request with buyer'; job.exception = true; addEvent(job, 'Cancellation review requested', 'The order is paused for manager review. No cancellation or refund has been assumed.', actor); notice(data, job, 'Cancellation review requested', 'Review the request and discuss next steps with the buyer.', 'manager'); return 'Review requested. This does not cancel the job or promise a refund.'
    case 'review_cancellation':
      if (role !== 'manager' || !job.status.startsWith('Cancellation review requested')) fail('There is no cancellation request waiting for manager review.')
      job.status = 'Cancellation request reviewed · follow-up needed'; job.actionOwner = 'Manager'; job.nextAction = 'Agree the next plan with the buyer'; job.exception = false; addEvent(job, 'Cancellation request reviewed', 'Manager recorded a review. The order is not marked cancelled and no refund has been assumed.', actor); notice(data, job, 'Cancellation request reviewed', 'Your manager will confirm the next plan.'); return 'Review recorded. No cancellation or refund was automatically applied.'
    case 'cancel_request':
      if (role !== 'buyer' || job.stage !== 'Quote') fail('A paid or in-production job cannot be cancelled as a simple request withdrawal.')
      job.status = 'Request withdrawn'; job.detailState = 'cancelled'; job.actionOwner = 'None'; job.nextAction = 'No action required'; job.exception = false; addEvent(job, 'Request withdrawn', 'No payment or production was started.', actor); return 'Request withdrawn before acceptance.'
    default: return fail('That action is not available for this role and stage.')
  }
}

/**
 * Job conversation. Only the job's buyer and its managing manager may post. Printers never post to buyers, and
 * admin is not a conversation participant. The buyer and manager conversation is private to these two parties.
 */
export function sendJobMessage(data: Dataset, userId: string | null, jobId: string, body: string): void {
  const account = resolveActor(data, userId)
  if (!account) throw new DomainError('Sign in to continue.')
  const job = data.jobs.find(item => item.id === jobId)
  if (!job || !canActOnJob(account, job)) throw new DomainError('This job is not available to your account.')
  if (account.role === 'printer') throw new DomainError('Printers cannot message buyers directly. Raise production updates with your manager.')
  if (account.role !== 'buyer' && account.role !== 'manager') throw new DomainError('Messages are only available to the buyer and their manager.')
  const text = body.trim()
  if (!text) throw new DomainError('Write a message before sending.')
  const isBuyer = account.role === 'buyer'
  data.messages.unshift({ id: `message-${Date.now()}`, jobId, conversationId: `conversation-${job.buyerId}`, senderId: isBuyer ? job.buyerId : job.managerId, senderRole: account.role, recipientId: isBuyer ? job.managerId : job.buyerId, recipientRole: isBuyer ? 'manager' : 'buyer', body: text.slice(0, 2000), at: now(), read: false })
  job.updatedAt = now()
}

/**
 * Internal production-partner choice on a quote. Manager only, and only for a quote and job the manager manages.
 * Writes manager-only economics (internal) and never the buyer-facing quotation total.
 */
export function selectInternalShop(data: Dataset, userId: string | null, quoteId: string, shopId: string): string {
  const account = resolveActor(data, userId)
  if (!account) throw new DomainError('Sign in to continue.')
  if (account.role !== 'manager') throw new DomainError('Only the assigned manager can select an internal production partner.')
  const quote = data.quotes.find(item => item.id === quoteId)
  const job = quote ? data.jobs.find(item => item.id === quote.jobId) : undefined
  if (!quote || !job || !canActOnJob(account, job) || quote.managerId !== account.managerId) throw new DomainError('This quote is not available to your account.')
  const shop = data.printShops.find(item => item.id === shopId)
  if (!shop || !(job.stage === 'Quote' || (job.stage === 'Production' && !job.printerId))) throw new DomainError('Choose a listed print partner before sending a production assignment.')
  quote.internal.shopId = shopId; quote.internal.productionCost = Math.round(quote.total * 0.62); quote.internal.managerMarkup = Math.round(quote.total * 0.2); quote.internal.printyFee = Math.round(quote.total * 0.04)
  return `${shop.name} selected for internal coordination.`
}
