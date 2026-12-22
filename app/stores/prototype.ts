import { defineStore } from 'pinia'
import seed from '~/data/mock-data.json'
import type { Dataset, Job, Quote, Role } from '~/types/domain'
import { simulateAction, sendJobMessage, selectInternalShop, type ActionPayload } from '~/services/mock/workflow'
import { buildScopedView, resolveActor, type Actor, type ScopedView } from '~/services/mock/access'
import { userFacingFailure } from '~/services/mock/errors'
import { ADMIN_ACCOUNT_ID, cloneRecords, decideSignIn } from '~/services/mock/session'
import {
  completePendingRequest, createPendingRequest, findBuyerAccountByEmail, findPendingRequest, issueVerificationToken,
  redeemVerificationToken, validateIdentity, verificationFailureMessage, type BuyerIdentity,
} from '~/services/mock/claims'

export type QuoteInput = { productId: string; quantity: number; managerId: string; deliveryLocation: string; notes: string; specifications?: Record<string, string> }
export type ClaimOutcome =
  | { ok: true; jobId: string }
  | { ok: false; message: string; reason?: 'unknown' | 'used' | 'superseded' | 'expired'; pendingId?: string }

// Prototype-only token. Production: a server-generated random value, stored only as a hash.
const newLinkToken = (): string => (globalThis.crypto?.randomUUID?.() ?? `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`)

// Expected refusals are shown as they are. Anything else is unexpected: the user sees a generic message, the raw
// error goes to the development console, and the caller restores the records from its snapshot.
function failureMessage(error: unknown): string {
  const failure = userFacingFailure(error)
  if (failure.unexpected) console.error('[printy] unexpected action failure', failure.detail)
  return failure.message
}

const copySeed = (): Dataset => JSON.parse(JSON.stringify(seed)) as Dataset
export const usePrototypeStore = defineStore('printy-prototype', {
  state: () => ({
    data: copySeed() as Dataset,
    // The signed-in demo account. The active role is derived from it (see getters); the URL never sets it.
    // null means signed out. Demo default session is buyer-2, as before.
    currentUserId: 'buyer-2' as string | null,
    selectedScenario: 'successful-order',
    selectedJobId: 'job-18',
    followedJobIds: [] as string[],
    toast: '',
    error: '',
    busy: false,
    mobileNavOpen: false,
  }),
  getters: {
    currentUser(state) { return state.data.users.find(person => person.id === state.currentUserId) },
    /** Acting account resolved from the session. Null when signed out or when the account is unknown. */
    actor(state): Actor | null { return resolveActor(state.data, state.currentUserId) },
    /** Active role: derived from the authenticated session only. */
    /** Active role, or null when signed out. Never a default role. */
    role(): Role | null { return (this.actor as Actor | null)?.role ?? null },
    roleLabel(): string { return this.role ? ({ buyer: 'Buyer', manager: 'Manager', printer: 'Printer', admin: 'Administrator' } as Record<Role, string>)[this.role] : '' },
    /** Every collection the UI may show, projected for the acting account. Components read this, not data. */
    view(state): ScopedView { return buildScopedView(state.data, state.currentUserId) },
    visibleJobs(): Job[] { return (this.view as ScopedView).jobs },
    visibleQuotes(): Quote[] { return (this.view as ScopedView).quotes },
    notificationsForRole(): Dataset['notifications'] { return (this.view as ScopedView).notifications },
    activeScenario(state) { return state.data.scenarioPresets.find(item => item.id === state.selectedScenario) },
  },
  actions: {
    /** Sign in to a demo account. The decision and the refusal reasons come from services/mock/session.ts. */
    setRole(role: Role, id?: string | null, options: { adminEntry?: boolean } = {}): boolean {
      const selectedJob = this.data.jobs.find(job => job.id === this.selectedJobId)
      const decision = decideSignIn(this.data, { role, userId: id, adminEntry: options.adminEntry, selectedJob })
      if (!decision.ok) { this.error = decision.reason; return false }
      this.switchSession(decision.userId)
      return true
    },
    /** Administrator sign-in. Only the dedicated administrator entry calls this; ordinary role choices cannot reach it. */
    signInAdministrator(userId: string = ADMIN_ACCOUNT_ID): boolean {
      return this.setRole('admin', userId, { adminEntry: true })
    },
    /** Replaces the session and clears role-specific transient state. Persistent records are untouched. */
    switchSession(userId: string | null) {
      this.currentUserId = userId
      this.followedJobIds = []
      this.toast = ''; this.error = ''
      this.mobileNavOpen = false
      const visible = this.visibleJobs
      if (!visible.some(job => job.id === this.selectedJobId)) this.selectedJobId = visible[0]?.id || ''
      this.persist()
    },
    /** Ends the session. Keeps records, payments and job history; clears the active account and transient state. */
    signOut() {
      this.switchSession(null)
      this.toast = 'You have signed out of this demo session.'
      this.persist()
    },
    resolveJob(id: string): Job | undefined {
      return this.visibleJobs.find(item => item.id === id)
    },
    resolveQuote(id: string): Quote | undefined {
      return this.visibleQuotes.find(item => item.id === id)
    },
    async runAction(jobId: string, action: string, payload?: ActionPayload) {
      if (this.busy) return
      this.busy = true; this.error = ''; this.toast = ''
      const before = cloneRecords(this.data)
      try { this.toast = await simulateAction(this.data, this.currentUserId, jobId, action, payload) }
      catch (error) { this.data = before; this.error = failureMessage(error) }
      finally { this.busy = false; this.persist() }
    },
    selectShopForQuote(quoteId: string, shopId: string) {
      const before = cloneRecords(this.data)
      try { this.toast = selectInternalShop(this.data, this.currentUserId, quoteId, shopId) }
      catch (error) { this.data = before; this.error = failureMessage(error); return }
      this.persist()
    },
    submitQuoteRequest(input: { productId: string; quantity: number; managerId: string; deliveryLocation: string; notes: string; specifications?: Record<string,string> }) {
      if (this.role !== 'buyer') { this.error = 'Only a buyer can submit a quote request.'; return '' }
      if (this.busy) return ''
      this.busy = true
      const product = this.data.products.find(item => item.id === input.productId)
      if (!product || input.quantity < 1 || !input.managerId || !input.deliveryLocation.trim()) { this.busy = false; this.error = 'Please complete the product, quantity, manager, and delivery location.'; return '' }
      const id = `request-new-${Date.now()}`; const jobId = `job-new-${Date.now()}`; const quoteId = `quote-new-${Date.now()}`
      const user = this.currentUser; const manager = this.data.managers.find(item => item.id === input.managerId)
      if (!user || !manager) { this.busy = false; this.error = 'Choose a valid demo account and manager.'; return '' }
      const specs = { size: 'A5', stock: '150gsm silk', colour: 'Full colour, both sides', finishing: 'Trimmed', ...(input.specifications || {}) }
      this.data.quoteRequests.unshift({ id, reference: `PR-${String(Date.now()).slice(-4)}`, buyerId: this.currentUserId ?? '', managerId: input.managerId, productId: input.productId, quantity: input.quantity, specifications: specs, requiredDate: new Date(Date.now() + 14 * 86400000).toISOString(), deliveryLocation: input.deliveryLocation, createdAt: new Date().toISOString(), state: 'submitted', jobId })
      this.data.quotes.unshift({ id: quoteId, requestId: id, buyerId: this.currentUserId ?? '', managerId: input.managerId, jobId, revision: 0, status: 'request_received', total: 0, currency: 'KES', validUntil: new Date(Date.now() + 7 * 86400000).toISOString(), estimateLabel: 'Timing to be confirmed by your manager', lineItems: [], customerNote: input.notes || 'Your manager will confirm the specification and pricing.', history: [], internal: { shopId: '', productionCost: 0, managerMarkup: 0, printyFee: 0 } })
      this.data.jobs.unshift({ id: jobId, code: `PT-${String(Date.now()).slice(-4)}`, quoteId, requestId: id, buyerId: this.currentUserId ?? '', managerId: input.managerId, printerId: null, shopId: null, productId: product.id, quantity: input.quantity, specifications: specs, stage: 'Quote', status: 'Request received · manager review', detailState: 'request_received', actionOwner: 'Manager', nextAction: 'Review requirements and prepare a quotation', expectedDate: new Date(Date.now() + 14 * 86400000).toISOString(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), exception: false, timeline: [{ id: `${jobId}-created`, stage: 'Quote', title: 'Quote request submitted', description: `${product.name} request sent to ${manager.name}. ${input.notes}`.trim(), actor: user.name, at: new Date().toISOString() }], deliveryAddress: input.deliveryLocation })
      this.data.notifications.unshift({ id: `notice-${Date.now()}`, userId: input.managerId, jobId, type: 'quote_request', title: 'New quote request', message: `${user.name} requested a quote for ${product.name}.`, at: new Date().toISOString(), read: false })
      this.selectedJobId = jobId; this.toast = 'Request sent to your selected manager. No printer has been assigned automatically.'; this.busy = false; this.persist(); return jobId
    },
    sendMessage(jobId: string, body: string) {
      const before = cloneRecords(this.data)
      try { sendJobMessage(this.data, this.currentUserId, jobId, body) }
      catch (error) { this.data = before; this.error = failureMessage(error); return }
      this.toast = 'Message added to this job conversation.'; this.persist()
    },
    /**
     * Anonymous visitor: keep the configured request as PENDING and issue a single-use link. Nothing becomes a
     * quote request, and nothing is attached to an account, until the link is redeemed.
     */
    startPublicQuoteRequest(input: QuoteInput, identityInput: { name: string; email: string; phone?: string }): { pendingId: string; token: string; email: string } | null {
      const identity = validateIdentity(identityInput)
      if (!identity.ok) { this.error = identity.reason; return null }
      const product = this.data.products.find(item => item.id === input.productId)
      if (!product || input.quantity < 1 || !input.managerId || !input.deliveryLocation.trim()) { this.error = 'Please complete the product, quantity, manager, and delivery location.'; return null }
      if (!this.data.managers.some(item => item.id === input.managerId)) { this.error = 'Choose a valid manager.'; return null }
      const before = cloneRecords(this.data)
      try {
        const now = Date.now()
        const pendingId = `pending-${now}`
        const specifications = { ...(input.specifications || {}) }
        createPendingRequest(this.data, {
          id: pendingId,
          input: { productId: input.productId, quantity: input.quantity, managerId: input.managerId, deliveryLocation: input.deliveryLocation.trim(), notes: input.notes, specifications },
          identity: identity.value as BuyerIdentity,
          createdAt: new Date(now).toISOString(),
        })
        const link = issueVerificationToken(this.data, { pendingId, token: newLinkToken(), now })
        this.error = ''
        this.toast = 'Your request is saved. Verify your email to send it to your manager.'
        this.persist()
        return { pendingId, token: link.token, email: link.email }
      } catch (error) {
        this.data = before; this.error = failureMessage(error); return null
      }
    },
    /** Issues a new link for a saved request. Earlier links for it stop working. */
    resendVerificationLink(pendingId: string): { token: string; email: string } | null {
      const pending = findPendingRequest(this.data, pendingId)
      if (!pending || pending.status !== 'awaiting_verification') { this.error = 'This request no longer needs verification.'; return null }
      const before = cloneRecords(this.data)
      try {
        const link = issueVerificationToken(this.data, { pendingId, token: newLinkToken(), now: Date.now() })
        this.error = ''
        this.toast = 'A new verification link is ready.'
        this.persist()
        return { token: link.token, email: link.email }
      } catch (error) {
        this.data = before; this.error = failureMessage(error); return null
      }
    },
    /**
     * Redeems a verification link: signs in the verified buyer (existing account for that email, or a new one)
     * and submits the saved request unchanged. A failed claim restores the records, so the link is not burned.
     */
    claimVerifiedRequest(token: string): ClaimOutcome {
      const before = cloneRecords(this.data)
      const redeemed = redeemVerificationToken(this.data, token, Date.now())
      if (!redeemed.ok) {
        const message = verificationFailureMessage(redeemed.reason)
        this.error = message
        return { ok: false, message, reason: redeemed.reason, pendingId: redeemed.pendingId }
      }
      const pending = findPendingRequest(this.data, redeemed.pendingId)
      if (!pending) { this.data = before; this.error = 'This request could not be found.'; return { ok: false, message: this.error } }
      if (pending.status === 'claimed' && pending.claimedJobId) {
        this.data = before
        return { ok: true, jobId: pending.claimedJobId }
      }
      let accountId = findBuyerAccountByEmail(this.data, redeemed.email)
      if (!accountId) {
        accountId = `buyer-new-${Date.now()}`
        const user = { id: accountId, name: pending.name, email: redeemed.email, phone: pending.phone, role: 'buyer' as const, initials: pending.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase(), status: 'active' }
        this.data.users.push(user)
        this.data.buyers.push({ ...user, managerId: pending.input.managerId })
      }
      this.switchSession(accountId)
      const jobId = this.submitQuoteRequest(pending.input)
      if (!jobId) { this.data = before; this.persist(); return { ok: false, message: this.error || 'The request could not be sent. Your details are saved; try again.' } }
      completePendingRequest(this.data, pending.id, jobId)
      this.toast = 'Email verified. Your request is with your manager.'
      this.error = ''
      this.persist()
      return { ok: true, jobId }
    },
    registerBuyer(input: { name: string; email: string; phone: string; managerId: string }) {
      if (!input.name.trim() || !input.email.includes('@') || !/^\\+254\\s?7/.test(input.phone.trim()) || !input.managerId) { this.error = 'Enter your name, a valid email, a Kenyan +254 7 phone number, and choose a manager.'; return false }
      const id = `buyer-new-${Date.now()}`
      const user = { id, name: input.name.trim(), email: input.email.trim(), phone: input.phone.trim(), role: 'buyer' as const, initials: input.name.trim().split(/\\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase(), status: 'active' }
      this.data.users.push(user); this.data.buyers.push({ ...user, managerId: input.managerId }); this.setRole('buyer', id); this.toast = 'Demo profile created locally. No real account was registered.'; this.persist(); return true
    },
    markRead(id: string) { if (!this.notificationsForRole.some(notification => notification.id === id)) return; const item = this.data.notifications.find(notification => notification.id === id); if (item) item.read = true; this.persist() },
    loadScenario(id: string) {
      if (this.role !== 'admin') { this.error = 'Only the administrator can change demonstration records.'; return }
      const scenario = this.data.scenarioPresets.find(item => item.id === id)
      if (!scenario) return
      this.data = copySeed(); this.selectedScenario = id; this.selectedJobId = scenario.jobId; this.switchSession(this.currentUserId); this.toast = `Loaded “${scenario.name}” demonstration records.`; this.error = ''; this.persist()
    },
    resetDemo() { if (this.role !== 'admin') { this.error = 'Only the administrator can reset demonstration records.'; return }; this.data = copySeed(); this.selectedScenario = 'successful-order'; this.selectedJobId = 'job-18'; this.followedJobIds = []; this.switchSession(this.currentUserId); this.toast = 'Demo data reset to the original fictional records.'; this.error = ''; this.persist() },
    persist() {
      if (import.meta.client) { localStorage.setItem('printy-prototype-state-v1', JSON.stringify({ data: this.data, currentUserId: this.currentUserId, selectedScenario: this.selectedScenario, selectedJobId: this.selectedJobId, followedJobIds: this.followedJobIds })); window.dispatchEvent(new Event('printy-prototype-saved')) }
    },
    hydrate(remote = false) {
      if (!import.meta.client) return
      try { const saved = localStorage.getItem('printy-prototype-state-v1'); if (saved) { const parsed = JSON.parse(saved); if (parsed.data?.jobs && parsed.data?.users) { this.data = parsed.data as Dataset; if (!remote) { const restored = 'currentUserId' in parsed ? (parsed.currentUserId ?? null) : this.currentUserId; this.currentUserId = restored && resolveActor(this.data, restored) ? restored : null; this.selectedScenario = parsed.selectedScenario || this.selectedScenario; this.selectedJobId = parsed.selectedJobId || this.selectedJobId }; this.followedJobIds = Array.isArray(parsed.followedJobIds) ? parsed.followedJobIds.filter((id: string) => this.visibleJobs.some(job => job.id === id)) : this.followedJobIds } } } catch { localStorage.removeItem('printy-prototype-state-v1') }
    },
    toggleJobFollow(jobId: string) {
      if (!this.visibleJobs.some(job => job.id === jobId)) { this.error = 'This job cannot be followed from the current role.'; return }
      this.followedJobIds = this.followedJobIds.includes(jobId) ? this.followedJobIds.filter(id => id !== jobId) : [...this.followedJobIds, jobId]
      this.toast = this.followedJobIds.includes(jobId) ? 'Live following enabled for this job in this browser.' : 'Live following paused for this job.'
      this.persist()
    },
  },
})
