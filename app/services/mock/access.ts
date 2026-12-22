// Role-scoped access and data projections for the mock services.
//
// Scope of this module: the prototype's own service boundary. It is enforced in the mock services and in the
// browser store. The full dataset still ships to the browser (mock-data.json), so this is NOT confidentiality
// against a user who inspects the client. Django REST Framework must enforce the same rules on the server.
//
// Rules are taken from the permitted backend (printy_api @ 13a629a): job access is limited to client, broker
// (manager) and assigned shop owner (printer) plus staff (jobs/messaging.py, api/visibility.py); a manager sees
// a client's full name, phone and email only when the client has paid for the job or the manager originated the
// client (accounts/services/client_visibility.py); a printer's job view omits client identity, financial split and
// raw pricing (jobs/managed_job_actor_serializers.py, api/visibility.py).
//
// This file must not import runtime modules through the `~` alias: the lifecycle tests run it under
// `node --experimental-strip-types`, which resolves only relative paths.
import type { Artwork, Dataset, Job, JobEvent, Payment, Quote, Role } from '~/types/domain'

export interface Actor {
  userId: string
  role: Role
  name: string
  buyerId?: string
  managerId?: string
  printerId?: string
}

type Delivery = Dataset['deliveries'][number]
type QualityCheck = Dataset['qualityChecks'][number]
type ProductionEvent = Dataset['productionEvents'][number]
type Message = Dataset['messages'][number]
type Notification = Dataset['notifications'][number]
type Printer = Dataset['printers'][number]
type Shop = Dataset['printShops'][number]

export interface ClientRecord {
  id: string
  name: string
  initials: string
  managerId: string
  email?: string
  phone?: string
  contactVisible: boolean
}

export interface ScopedView {
  actor: Actor | null
  jobs: Job[]
  quotes: Quote[]
  artwork: Artwork[]
  payments: Payment[]
  deliveries: Delivery[]
  qualityChecks: QualityCheck[]
  productionEvents: ProductionEvent[]
  messages: Message[]
  notifications: Notification[]
  clients: ClientRecord[]
  buyers: BuyerRecord[]
  managers: Dataset['managers']
  users: Dataset['users']
  quoteRequests: Dataset['quoteRequests']
  printers: Printer[]
  shops: Shop[]
}

/** Buyer record with contact fields only where the acting role may see them. */
export type BuyerRecord = Omit<Dataset['buyers'][number], 'email' | 'phone'> & { email?: string; phone?: string }

// ---------- identity ----------

/** Resolves the acting account from the signed-in user id. Unknown or unmapped accounts resolve to null. */
export function resolveActor(data: Dataset, userId?: string | null): Actor | null {
  if (!userId) return null
  const user = data.users.find(item => item.id === userId)
  if (!user) return null
  const base = { userId: user.id, name: user.name }
  if (user.role === 'buyer') return data.buyers.some(item => item.id === user.id) ? { ...base, role: 'buyer', buyerId: user.id } : null
  if (user.role === 'manager') {
    const manager = data.managers.find(item => item.userId === user.id)
    return manager ? { ...base, role: 'manager', managerId: manager.id } : null
  }
  if (user.role === 'printer') {
    // Existing prototype convention: printer account user-pN operates printer-N.
    const printer = user.id.startsWith('user-p') ? data.printers.find(item => item.id === `printer-${user.id.slice(6)}`) : undefined
    return printer ? { ...base, role: 'printer', printerId: printer.id } : null
  }
  if (user.role === 'admin') return user.id === 'user-admin' ? { ...base, role: 'admin' } : null
  return null
}

/** The owner key used by Notification.userId for this actor. */
export function notificationKey(actor: Actor): string {
  if (actor.role === 'buyer') return actor.buyerId || actor.userId
  if (actor.role === 'manager') return actor.managerId || actor.userId
  if (actor.role === 'printer') return actor.printerId || actor.userId
  return actor.userId
}

// ---------- job authorization ----------

/** Job-level relationship check. Admin is staff and sees every job. */
export function canSeeJob(actor: Actor | null, job: Job): boolean {
  if (!actor) return false
  if (actor.role === 'admin') return true
  if (actor.role === 'buyer') return job.buyerId === actor.buyerId
  if (actor.role === 'manager') return job.managerId === actor.managerId
  // A printer is authorised only for the job currently assigned to it. Reassignment removes this relationship.
  return Boolean(job.printerId) && job.printerId === actor.printerId
}

/** Mutation check used by the workflow service. Same relationship as visibility, with no role-only shortcut. */
export function canActOnJob(actor: Actor | null, job: Job): boolean {
  return canSeeJob(actor, job)
}

// ---------- client contact (manager rule, backend law 37-41) ----------

const firstName = (name: string) => name.trim().split(/\s+/)[0] || 'Customer'

function paidForJob(data: Dataset, jobId: string) {
  return data.payments.some(payment => payment.jobId === jobId && payment.state === 'confirmed')
}

/** A manager sees a client's full name, phone and email only when the client originated with that manager, or when a job for this client managed by this manager is paid. */
export function managerMayViewClientContact(data: Dataset, actor: Actor, buyerId: string, jobId?: string): boolean {
  if (actor.role === 'admin') return true
  if (actor.role !== 'manager') return false
  const buyer = data.buyers.find(item => item.id === buyerId)
  if (buyer?.managerId === actor.managerId) return true
  return data.jobs.some(job => job.buyerId === buyerId && job.managerId === actor.managerId && (!jobId || job.id === jobId) && paidForJob(data, job.id))
}

/** Client identity as the acting role may see it. Printers never receive client identity. */
export function clientRecordFor(data: Dataset, actor: Actor | null, buyerId: string, jobId?: string): ClientRecord | null {
  const buyer = data.buyers.find(item => item.id === buyerId)
  if (!buyer || !actor) return null
  const base = { id: buyer.id, initials: buyer.initials, managerId: buyer.managerId }
  if (actor.role === 'admin' || (actor.role === 'buyer' && actor.buyerId === buyerId)) return { ...base, name: buyer.name, email: buyer.email, phone: buyer.phone, contactVisible: true }
  if (actor.role === 'manager') {
    const visible = managerMayViewClientContact(data, actor, buyerId, jobId)
    return visible
      ? { ...base, name: buyer.name, email: buyer.email, phone: buyer.phone, contactVisible: true }
      : { ...base, name: firstName(buyer.name), initials: buyer.initials, contactVisible: false }
  }
  if (actor.role === 'printer') return { ...base, name: 'Customer', initials: '', contactVisible: false }
  return null
}

// ---------- buyer-facing copy (the buyer never sees internal instructions) ----------

const INTERNAL_WORDS = /printer|partner|assign|reassign|declin|shop|production team|coordinat|prepare customer|send revised|arrange dispatch|record finishing|corrective run|update the production|complete the corrective|submitted for inspection|record production|accept or decline/i

const BUYER_EVENT_COPY: Record<string, { title: string; description: string }> = {
  'Request received': { title: 'Request received', description: 'Your manager has your print requirements.' },
  'Quote request received': { title: 'Request received', description: 'Your manager reviewed the print requirements and prepared a customer-facing quotation.' },
  'Quote prepared · awaiting your decision': { title: 'Quote prepared · awaiting your decision', description: 'Review and accept the quotation.' },
  'Manager is preparing your quotation': { title: 'Quote in preparation', description: 'Your manager is preparing your quotation.' },
  'Quotation accepted': { title: 'Quotation accepted', description: 'You accepted the current quotation.' },
  'Quotation revised': { title: 'Quotation revised', description: 'A revised quotation is ready to review.' },
  'Revision requested': { title: 'Revision requested', description: 'Your revision request has been sent to your manager.' },
  'Quotation declined': { title: 'Quotation declined', description: 'You declined the quotation.' },
  'Artwork review in progress': { title: 'Artwork review in progress', description: 'Your manager is reviewing your artwork.' },
  'Artwork corrections requested': { title: 'Artwork corrections requested', description: 'Upload a corrected version of your artwork.' },
  'Corrections requested': { title: 'Artwork corrections requested', description: 'Upload a corrected version of your artwork.' },
  'Artwork approved': { title: 'Artwork approved', description: 'Print-ready artwork approved by your manager.' },
  'Payment awaiting confirmation': { title: 'Payment awaiting confirmation', description: 'Waiting for M-Pesa confirmation.' },
  'Payment request sent': { title: 'Payment request sent', description: 'A payment request was sent. A request is not proof of payment.' },
  'Payment could not be confirmed': { title: 'Payment could not be confirmed', description: 'Retry the payment when you are ready.' },
  'Payment not completed': { title: 'Payment not completed', description: 'The payment attempt did not complete. You can retry.' },
  'Payment response timed out': { title: 'Payment outcome under review', description: 'No verified result was received. Do not assume success or failure.' },
  'Ready for payment': { title: 'Ready for payment', description: 'Pay the approved amount to continue.' },
  'Payment confirmed': { title: 'Payment confirmed', description: 'Confirmation simulated; no real money moved.' },
  'Printer acceptance needed': { title: 'Production planning', description: 'Your manager is arranging production.' },
  'Production assignment sent': { title: 'Production planning', description: 'Your manager is arranging production.' },
  'Assignment accepted': { title: 'Production planning', description: 'Your production partner confirmed the work.' },
  'Production started': { title: 'Production started', description: 'Your order is in production.' },
  'Production underway': { title: 'Production underway', description: 'Your order is in production.' },
  'Production update': { title: 'Production update', description: 'Your order is in production.' },
  'Production delayed': { title: 'Production update', description: 'Your manager is coordinating an updated production plan.' },
  'Production delay reported': { title: 'Production update', description: 'Your manager is coordinating an updated production plan.' },
  'Production plan updated': { title: 'Production plan updated', description: 'Your manager is coordinating an updated production plan.' },
  'Assignment declined': { title: 'Production plan updated', description: 'Your manager is arranging another suitable production option.' },
  'Printer declined assignment': { title: 'Production plan updated', description: 'Your manager is arranging another suitable production option.' },
  'New production partner selected': { title: 'Production plan updated', description: 'Your manager is arranging another suitable production option.' },
  'Finishing in progress': { title: 'Finishing in progress', description: 'Your order is being finished.' },
  'Printing and finishing completed': { title: 'Production completed', description: 'Printing and finishing are complete.' },
  'Production completed': { title: 'Production completed', description: 'Printing and finishing are complete.' },
  'Rework arranged': { title: 'Corrective work arranged', description: 'Corrective production is arranged before reinspection.' },
  'Rework in progress': { title: 'Corrective work in progress', description: 'Your order is being corrected before reinspection.' },
  'Quality inspection failed': { title: 'Corrective work needed', description: 'Delivery is blocked while corrective work is arranged.' },
  'Quality check failed': { title: 'Corrective work needed', description: 'Delivery is blocked while corrective work is arranged.' },
  'Quality check passed': { title: 'Quality check passed', description: 'Your order is being prepared for delivery.' },
  'Quality approved': { title: 'Quality check passed', description: 'Your order is being prepared for delivery.' },
  'Dispatched': { title: 'Dispatched', description: 'Order left for the named delivery area; dispatch was not treated as completion.' },
  'Delivery dispatched': { title: 'Dispatched', description: 'Your order is on its way. Confirm receipt at handover.' },
  'Dispatch recorded': { title: 'Dispatched', description: 'Dispatch is not proof of delivery. Waiting for handover.' },
  'Delivery attempt unsuccessful': { title: 'Delivery needs rescheduling', description: 'Your manager will coordinate another handover attempt.' },
  'Delivery rescheduled': { title: 'Delivery rescheduled', description: 'A new handover attempt has been arranged.' },
  'Receipt confirmed': { title: 'Receipt confirmed', description: 'You confirmed handover; the order is complete.' },
  'Receipt confirmed · order complete': { title: 'Receipt confirmed', description: 'You confirmed handover; the order is complete.' },
  'Cancellation review requested': { title: 'Cancellation review requested', description: 'The order is paused for manager review. No cancellation or refund has been assumed.' },
  'Cancellation request reviewed': { title: 'Cancellation request reviewed', description: 'Your manager is discussing the next plan with you.' },
  'Request withdrawn': { title: 'Request withdrawn', description: 'No payment or production was started.' },
}

/** Buyer copy for timeline events that are not listed above is omitted, never guessed. Artwork version events use a generic line. */
function buyerEventCopy(title: string): { title: string; description: string } | undefined {
  if (BUYER_EVENT_COPY[title]) return BUYER_EVENT_COPY[title]
  if (/^Artwork version \d+ submitted$/.test(title)) return { title, description: 'Your artwork version was received for manager review.' }
  return undefined
}

function buyerActorLabel(actor: string, data: Dataset, buyerName: string): string {
  if (buyerName && actor.includes(buyerName)) return 'You'
  if (/Manager|manager/.test(actor) || data.managers.some(item => actor.includes(item.name))) return 'Your Printy manager'
  if (/printer|production team/i.test(actor) || data.printers.some(item => actor.includes(item.name))) return 'Production team'
  return 'Printy'
}

const STAGE_BUYER_STATUS: Record<string, string> = { Quote: 'Quote in preparation', Artwork: 'Artwork review in progress', Payment: 'Payment step', Production: 'Production in progress', 'Quality Check': 'Quality check underway', Delivery: 'Delivery in progress' }

function buyerStatus(job: Job): string {
  if (job.status.startsWith('Cancellation review requested')) return 'Cancellation under manager review'
  if (job.stage === 'Production' && INTERNAL_WORDS.test(job.status)) {
    const map: Record<string, string> = { assigned: 'Production is being arranged', not_started: 'Production is being arranged', reassignment_required: 'Production plan update', accepted: 'Production is being arranged', printing: 'Printing is in progress', finishing: 'Finishing is in progress', delayed: 'Production update', rework: 'Corrective work in progress' }
    return map[job.detailState] || 'Production in progress'
  }
  if (job.stage === 'Quality Check') return job.detailState === 'failed' ? 'Corrective work needed before delivery' : 'Quality check underway'
  if (job.stage === 'Delivery') {
    if (job.detailState === 'delivery_failed') return 'Delivery needs rescheduling'
  }
  return INTERNAL_WORDS.test(job.status) ? STAGE_BUYER_STATUS[job.stage] || 'In progress' : job.status
}

function buyerNextAction(job: Job): string {
  if (job.status.startsWith('Cancellation review requested')) return 'Your manager is reviewing the cancellation request.'
  if ((job.actionOwner === 'Buyer' || job.actionOwner === 'None') && !INTERNAL_WORDS.test(job.nextAction)) return job.nextAction
  if (job.stage === 'Quote') return 'Your manager is preparing your quotation.'
  if (job.stage === 'Artwork') return 'Your manager is reviewing your artwork.'
  if (job.stage === 'Payment') return 'Your manager is checking the payment status.'
  if (job.stage === 'Production') {
    if (job.detailState === 'delayed') return 'Your manager is coordinating an updated production plan.'
    if (job.detailState === 'reassignment_required') return 'Your manager is arranging a suitable production option.'
    if (job.detailState === 'printing' || job.detailState === 'finishing' || job.detailState === 'rework') return 'Your order is in production.'
    return 'Your manager is arranging production.'
  }
  if (job.stage === 'Quality Check') return job.detailState === 'failed' ? 'Your manager is arranging corrective work.' : 'Quality checking is underway.'
  if (job.stage === 'Delivery') return job.detailState === 'delivery_failed' ? 'Your manager will coordinate another handover attempt.' : 'Your order is being prepared for delivery.'
  return 'Your manager is following up on your order.'
}

// ---------- printer-facing copy (operational only) ----------

const PRINTER_EXCLUDED_EVENT = /payment|quote|artwork|request|revision|buyer|invoice/i

function printerNextAction(job: Job): string {
  if (job.actionOwner === 'Manager') return 'Awaiting manager coordination.'
  return job.nextAction
}

// ---------- job projections ----------

/** Returns the job as the acting role may see it, or null when the role has no relationship with it. */
export function projectJob(data: Dataset, actor: Actor | null, job: Job): Job | null {
  if (!canSeeJob(actor, job) || !actor) return null
  if (actor.role === 'admin' || actor.role === 'manager') return { ...job, timeline: [...job.timeline] }
  if (actor.role === 'buyer') {
    const { printerId: _printer, shopId: _shop, ...rest } = job
    const buyerName = data.buyers.find(item => item.id === job.buyerId)?.name || ''
    const timeline: JobEvent[] = job.timeline.flatMap(event => {
      const copy = buyerEventCopy(event.title)
      return copy ? [{ ...event, title: copy.title, description: copy.description, actor: buyerActorLabel(event.actor, data, buyerName) }] : []
    })
    const owner = job.actionOwner === 'Buyer' || job.actionOwner === 'None' ? job.actionOwner : 'Manager'
    return { ...rest, printerId: null, shopId: null, status: buyerStatus(job), nextAction: buyerNextAction(job), actionOwner: owner, timeline }
  }
  // printer: production-relevant fields only. Client identity, delivery address and payment records are withheld.
  const printer = data.printers.find(item => item.id === job.printerId)
  // Client and manager identities are replaced by role labels; a printer works with "Printy manager", not a person.
  const buyerNames = data.buyers.map(item => item.name)
  const managerNames = data.managers.map(item => item.name)
  const printerLabel = (actorName: string) => {
    if (/payment|buyer|customer/i.test(actorName) || buyerNames.includes(actorName)) return 'Customer'
    if (managerNames.includes(actorName) || /manager/i.test(actorName)) return 'Printy manager'
    return actorName
  }
  const timeline = job.timeline.filter(event => (event.stage === 'Production' || event.stage === 'Quality Check') && !PRINTER_EXCLUDED_EVENT.test(event.title))
    .map(event => ({ ...event, actor: printerLabel(event.actor) }))
  return { ...job, buyerId: '', deliveryAddress: '', shopId: printer?.shopId ?? null, nextAction: printerNextAction(job), timeline }
}

// ---------- full scoped view ----------

/** The single projection the store reads. Every collection is filtered to the acting role's relationships. */
export function buildScopedView(data: Dataset, userId?: string | null): ScopedView {
  const actor = resolveActor(data, userId)
  const empty: ScopedView = { actor: null, jobs: [], quotes: [], artwork: [], payments: [], deliveries: [], qualityChecks: [], productionEvents: [], messages: [], notifications: [], clients: [], buyers: [], managers: [], users: [], quoteRequests: [], printers: [], shops: [] }
  if (!actor) return empty
  const visible = data.jobs.filter(job => canSeeJob(actor, job))
  const ids = new Set(visible.map(job => job.id))
  const inScope = <T extends { jobId: string }>(items: T[]) => items.filter(item => ids.has(item.jobId))
  const jobs = visible.map(job => projectJob(data, actor, job)).filter((job): job is Job => Boolean(job))

  let quotes: Quote[] = []
  if (actor.role === 'admin') quotes = data.quotes
  else if (actor.role === 'manager') quotes = data.quotes.filter(quote => quote.managerId === actor.managerId)
  else if (actor.role === 'buyer') quotes = data.quotes.filter(quote => quote.buyerId === actor.buyerId && quote.status !== 'draft').map(({ internal: _internal, ...quote }) => quote as Quote)

  let artwork = inScope(data.artwork)
  if (actor.role === 'printer') artwork = artwork.filter(file => file.reviewState === 'approved').map(file => ({ ...file, uploadedBy: 'Customer' }))

  let payments: Payment[] = []
  if (actor.role === 'admin') payments = data.payments
  else if (actor.role === 'manager') payments = inScope(data.payments).map(({ payerPhone: _phone, ...payment }) => payment as Payment)
  else if (actor.role === 'buyer') payments = data.payments.filter(payment => payment.buyerId === actor.buyerId)

  let deliveries: Delivery[] = []
  if (actor.role === 'admin' || actor.role === 'manager') deliveries = inScope(data.deliveries)
  else if (actor.role === 'buyer') deliveries = inScope(data.deliveries)

  // Inspector names are staff identities: not shown to buyers or printers.
  let qualityChecks = inScope(data.qualityChecks)
  if (actor.role === 'buyer' || actor.role === 'printer') qualityChecks = qualityChecks.map(check => ({ ...check, inspector: '' }))

  let productionEvents: ProductionEvent[] = []
  if (actor.role === 'admin' || actor.role === 'manager') productionEvents = inScope(data.productionEvents)
  else if (actor.role === 'printer') productionEvents = inScope(data.productionEvents).filter(event => event.printerId === actor.printerId)

  // The prototype has no manager-printer channel: every seeded message is manager-buyer. Printers receive production events only.
  let messages: Message[] = []
  if (actor.role === 'admin') messages = data.messages
  else if (actor.role === 'manager' || actor.role === 'buyer') messages = inScope(data.messages)

  const key = notificationKey(actor)
  let notifications: Notification[] = actor.role === 'admin' ? data.notifications : data.notifications.filter(item => item.userId === key)
  // A printer keeps a ticket only while it holds that job; reassignment removes older tickets from its feed.
  if (actor.role === 'printer') notifications = notifications.filter(item => ids.has(item.jobId))
  if (actor.role === 'buyer') {
    notifications = notifications.map(item => {
      const copy = buyerNotificationCopy(item)
      return copy ? { ...item, title: copy.title, message: copy.message } : item
    }).filter(item => !INTERNAL_WORDS.test(item.message) || item.message === 'Your manager is arranging production.')
  }

  // Buyers: admin sees all; a manager sees clients assigned to them or appearing on their jobs; a buyer sees only themself.
  const managedBuyerIds = new Set(data.jobs.filter(job => job.managerId === actor.managerId).map(job => job.buyerId))
  let buyerList: Dataset['buyers'] = []
  if (actor.role === 'admin') buyerList = data.buyers
  else if (actor.role === 'manager') buyerList = data.buyers.filter(buyer => buyer.managerId === actor.managerId || managedBuyerIds.has(buyer.id))
  else if (actor.role === 'buyer') buyerList = data.buyers.filter(buyer => buyer.id === actor.buyerId)
  const buyers: BuyerRecord[] = buyerList.map(buyer => {
    if (actor.role === 'admin' || actor.role === 'buyer') return buyer
    const record = clientRecordFor(data, actor, buyer.id)
    if (!record) return buyer
    if (record.contactVisible) return buyer
    const { email: _e, phone: _p, ...rest } = buyer
    return { ...rest, name: record.name }
  })
  let clients: ClientRecord[] = []
  if (actor.role === 'admin') clients = data.buyers.map(buyer => clientRecordFor(data, actor, buyer.id)).filter((item): item is ClientRecord => Boolean(item))
  else if (actor.role === 'manager') clients = data.buyers.filter(buyer => buyer.managerId === actor.managerId).map(buyer => clientRecordFor(data, actor, buyer.id)).filter((item): item is ClientRecord => Boolean(item))
  // Managers: admin sees all; a buyer sees the managers named on their own jobs, quotes and requests; a manager sees only self.
  let managers: Dataset['managers'] = []
  if (actor.role === 'admin') managers = data.managers
  else if (actor.role === 'manager') managers = data.managers.filter(item => item.id === actor.managerId)
  else if (actor.role === 'buyer') {
    const named = new Set<string>([...visible.map(job => job.managerId), ...data.quotes.filter(q => q.buyerId === actor.buyerId).map(q => q.managerId), ...data.quoteRequests.filter(r => r.buyerId === actor.buyerId).map(r => r.managerId), ...data.buyers.filter(b => b.id === actor.buyerId).map(b => b.managerId)])
    managers = data.managers.filter(item => named.has(item.id))
  }
  // Users: admin sees all accounts; any other role sees only its own account.
  const users = actor.role === 'admin' ? data.users : data.users.filter(user => user.id === actor.userId)
  // Quote requests follow the same relationships as quotes.
  let quoteRequests: Dataset['quoteRequests'] = []
  if (actor.role === 'admin') quoteRequests = data.quoteRequests
  else if (actor.role === 'manager') quoteRequests = data.quoteRequests.filter(item => item.managerId === actor.managerId)
  else if (actor.role === 'buyer') quoteRequests = data.quoteRequests.filter(item => item.buyerId === actor.buyerId)

  let printers: Printer[] = []
  let shops: Shop[] = []
  if (actor.role === 'admin' || actor.role === 'manager') {
    printers = data.printers
    shops = data.printShops
  } else if (actor.role === 'printer') {
    printers = data.printers.filter(item => item.id === actor.printerId)
    const own = data.printers.find(item => item.id === actor.printerId)
    shops = data.printShops.filter(item => item.id === own?.shopId)
  }

  return { actor, jobs, quotes, artwork, payments, deliveries, qualityChecks, productionEvents, messages, notifications, clients, buyers, managers, users, quoteRequests, printers, shops }
}

const BUYER_NOTICE_COPY: Record<string, { title: string; message: string }> = {
  'Printer acceptance needed': { title: 'Production planning', message: 'Your manager is arranging production.' },
  'New production assignment': { title: 'Production planning', message: 'Your manager is arranging production.' },
  'Production accepted': { title: 'Production planning', message: 'Your production partner confirmed the work.' },
  'Production started': { title: 'Production started', message: 'Your print order is moving into production.' },
  'Production underway': { title: 'Production underway', message: 'Your order is in production.' },
  'Production delay': { title: 'Production update', message: 'Your manager is coordinating an updated production plan.' },
  'Production exception': { title: 'Production update', message: 'Your manager is coordinating an updated production plan.' },
  'Production activity updated': { title: 'Production update', message: 'Your order is in production.' },
  'Printer declined assignment': { title: 'Production plan update', message: 'Your manager is arranging a suitable production option.' },
  'Finishing in progress': { title: 'Finishing in progress', message: 'Your order is being finished.' },
  'Quality inspection failed': { title: 'Corrective work needed', message: 'Delivery is blocked while your manager arranges corrective work.' },
  'Quality check failed': { title: 'Corrective work needed', message: 'Delivery is blocked while your manager arranges corrective work.' },
  'Quality check passed': { title: 'Quality check passed', message: 'Your order is being prepared for delivery.' },
  'Order dispatched': { title: 'Dispatched', message: 'Your order is on its way. Confirm receipt at handover.' },
  'Delivery dispatched': { title: 'Dispatched', message: 'Your order is on its way. Confirm receipt at handover.' },
  'Delivery needs rescheduling': { title: 'Delivery needs rescheduling', message: 'Your manager will coordinate another handover attempt.' },
  'Quote revision requested': { title: 'Quote revision requested', message: 'Your manager will send a revised quotation.' },
  'Manager is preparing your quotation': { title: 'Quote in preparation', message: 'Your manager is preparing your quotation.' },
  'Artwork review in progress': { title: 'Artwork review in progress', message: 'Your manager is reviewing your artwork.' },
}

function buyerNotificationCopy(item: Notification): { title: string; message: string } | undefined {
  return BUYER_NOTICE_COPY[item.title] || (INTERNAL_WORDS.test(item.message) ? { title: 'Order update', message: 'Your manager will update you on this order.' } : undefined)
}
