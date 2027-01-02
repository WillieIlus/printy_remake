/**
 * Printy domain types.
 *
 * These mirror the Django REST Framework backend (`printy_api`). Field names
 * follow the API serializers, not a private frontend vocabulary. Where the
 * backend exposes an internal status, the canonical customer-facing stage is
 * derived in `utils/stages.ts` — the frontend never invents a second job model.
 */

export type Role = 'buyer' | 'manager' | 'printer' | 'admin' | 'system'

export type AccountStatus = 'active' | 'pending' | 'suspended' | 'restricted'

export type VerificationStatus = 'verified' | 'pending' | 'not_required'

/** The five canonical customer-facing stages. Nothing else is customer-facing. */
export type CanonicalStage = 'quote' | 'payment' | 'artwork' | 'production' | 'delivery'

export const CANONICAL_STAGES: CanonicalStage[] = [
  'quote',
  'payment',
  'artwork',
  'production',
  'delivery',
]

export type StageState = 'not_started' | 'in_progress' | 'complete' | 'blocked'

export type PaymentStatus =
  | 'unpaid'
  | 'initiated'
  | 'pending'
  | 'under_review'
  | 'paid'
  | 'failed'
  | 'refunded'

export type ArtworkStatus =
  | 'not_required'
  | 'awaiting_buyer'
  | 'manager_has_file'
  | 'manager_uploaded'
  | 'manager_review'
  | 'proof_uploaded'
  | 'proof_approved'
  | 'print_ready'
  | 'rejected'

export type JobStatus =
  | 'draft'
  | 'quoted'
  | 'awaiting_payment'
  | 'payment_confirmed'
  | 'assigned'
  | 'in_production'
  | 'finishing'
  | 'ready'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'disputed'

export interface User {
  id: number
  email: string
  first_name: string
  last_name: string
  /** Legacy single-field name (accounts created before/without first/last). */
  name?: string | null
  phone: string | null
  role: Role
  account_status: AccountStatus
  verification_status: VerificationStatus
  date_joined: string
  last_active: string | null
  avatar_url: string | null
  shop_name?: string | null
  /* Referral loop (GET /auth/me/) — screen 08 "Share Printy with a friend". */
  referral_code?: string | null
  referral_signups?: number | null
  referral_active?: number | null
  referral_requests?: number | null
  is_email_verified?: boolean | null
  is_phone_verified?: boolean | null
}

export interface PublicUser {
  id: number
  first_name: string
  last_name: string
  role: Role
  shop_name?: string | null
}

export interface AuthSession {
  user: User
  access: string | null
  refresh: string | null
}

export interface ManagerSummary {
  id: number
  public_id: string
  name: string
  initials: string
  verified: boolean
  job_count: number
  rating: number | null
  areas: string[]
  availability: string
  turnaround: string | null
  estimated_price: number | null
  recommended: boolean
  chosen: boolean
  avatar_url: string | null
}

export interface PrinterSummary {
  id: number
  name: string
  initials: string
  slug: string
  capability_score: number
  production_cost: number
  estimated_total: number
  turnaround: string
  finishing: string[]
  in_stock: boolean
}

export interface QuoteItem {
  id: number
  product: string
  product_category: string
  quantity: number
  size: string | null
  paper: string | null
  gsm: string | null
  colour: string | null
  sides: string | null
  finishing: string[]
  unit_price: number
  total: number
}

export interface QuoteFinancials {
  currency: string
  subtotal: number
  printy_fee: number
  delivery_fee: number
  /** Client-facing total. */
  client_total: number
  /** Manager-only fields — never serialised to a buyer. */
  shop_total?: number
  manager_markup?: number
  manager_payout?: number
  shop_payout?: number
}

export interface Quote {
  id: number
  reference: string
  legacy_type: string
  status: 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired' | 'superseded'
  item: QuoteItem
  financials: QuoteFinancials
  speed_tier: string
  due_date: string | null
  markup_percent: number | null
  sent_at: string | null
  accepted_at: string | null
  expires_at: string | null
  manager: PublicUser | null
  printer: PrinterSummary | null
  share_token: string | null
}

export interface Payment {
  id: number
  reference: string
  status: PaymentStatus
  amount: number
  currency: string
  method: string
  mpesa_receipt: string | null
  initiated_at: string | null
  paid_at: string | null
  reviewed_at: string | null
  failure_reason: string | null
}

export interface ArtworkVersion {
  id: number
  version: number
  file_name: string
  file_reference: string
  file_url: string | null
  content_type: string | null
  size_bytes: number | null
  uploaded_by: PublicUser | null
  uploaded_at: string
  review_status: 'pending' | 'in_review' | 'approved' | 'rejected'
  approval_status: 'not_requested' | 'pending' | 'approved' | 'rejected'
  handover_status: 'not_sent' | 'sent_to_printer' | 'printer_confirmed'
  is_active: boolean
  was_sent_to_printer: boolean
  note: string | null
}

export interface ArtworkWorkflow {
  buyer_declaration: 'upload_now' | 'manager_has_it' | 'later'
  manager_possession: 'unknown' | 'confirmed' | 'not_received'
  versions: ArtworkVersion[]
  active_version: ArtworkVersion | null
  handover: {
    uploaded_by: PublicUser | null
    manager_confirmed_at: string | null
    reviewed_by: PublicUser | null
    approved_by: PublicUser | null
    approved_version: number | null
    sent_to_printer_at: string | null
    printer_confirmed_at: string | null
  }
}

export type ProductionActivity =
  | 'job_acceptance'
  | 'artwork_check'
  | 'printing'
  | 'finishing'
  | 'quality_check'
  | 'ready_for_dispatch'

export type ActivityState = 'done' | 'in_progress' | 'queued' | 'pending'

export interface ProductionActivityState {
  key: ProductionActivity
  label: string
  state: ActivityState
  started_at: string | null
  completed_at: string | null
  note: string | null
}

export interface JobEvent {
  id: number
  occurred_at: string
  actor: PublicUser | null
  actor_role: Role | null
  event: string
  label: string
  detail: string | null
  stage: CanonicalStage
}

export interface JobTicket {
  id: number
  reference: string
  title: string
  description: string | null
  status: JobStatus
  quantity: number
  specifications: Record<string, string | number | null>
  buyer: PublicUser | null
  manager: PublicUser | null
  printer: PublicUser | null
  quote: Quote | null
  payment: Payment | null
  artwork: ArtworkWorkflow | null
  production: {
    activities: ProductionActivityState[]
    qc_approved_by: PublicUser | null
    qc_approved_at: string | null
    dispatch_authorised_by: PublicUser | null
    dispatch_authorised_at: string | null
    dispatched_by: PublicUser | null
    dispatched_at: string | null
    received_confirmed_by: PublicUser | null
    received_confirmed_at: string | null
  } | null
  delivery: {
    method: string | null
    receiver: string | null
    tracking_ref: string | null
    notes: string | null
    dispatched_at: string | null
    delivered_at: string | null
    /** Ticket-level completion timestamp (receipt confirmed). */
    completed_at: string | null
    /** The private handover code is never returned by the API. */
    handover_code: null
  } | null
  stages: StageProgress[]
  current_stage: CanonicalStage
  /** Numeric QuoteRequest id when the ticket is still in the quote stage. */
  quote_request_id?: number | null
  stage_percent: number
  responsible_party: string | null
  next_action: NextAction | null
  due_date: string | null
  created_at: string
  updated_at: string
  /** Server-computed links (backend `/app/...` link mapping). */
  links: Record<string, string> | null
}

export interface StageProgress {
  key: CanonicalStage
  label: string
  state: StageState
  percent: number
  /** Short human summary, e.g. "25% · With manager". */
  summary: string | null
  time_taken: string | null
  estimated_remaining: string | null
  started_at: string | null
  expected_completion: string | null
  current_activity: string | null
  next_activity: string | null
  activities: ProductionActivityState[]
}

export interface NextAction {
  key: string
  label: string
  /** Role that must perform it — the server's owner_role. */
  actor: Role | 'none'
  /** Endpoint the action maps to, when the backend supports it. */
  method: 'GET' | 'POST' | 'PATCH' | null
  href: string | null
  disabled: boolean
  reason: string | null
}

export interface Message {
  id: number | string
  conversation: string
  sender: PublicUser | null
  sender_role: Role | null
  body: string
  attachments: FileAttachment[]
  sent_at: string
  read_at: string | null
  /** Federated thread item kind: message | stage_event | file | payment | note. */
  kind?: string
}

export interface FileAttachment {
  id: number
  name: string
  url: string
  content_type: string
  size_bytes: number
}

export interface NotificationItem {
  id: number
  kind: string
  title: string
  body: string | null
  read: boolean
  created_at: string
  href: string | null
  priority: string
}

export interface QuoteRequestItem {
  id: number
  title: string
  quantity: number
  spec_text?: string | null
}

export interface QuoteRequest {
  id: number
  request_reference: string
  status: string
  raw_status: string
  status_label: string
  manager_selection_mode: string
  customer_name: string
  customer_email: string
  customer_phone: string
  holder: string | null
  spec_summary: string | null
  request_snapshot?: Record<string, unknown> | null
  items: QuoteRequestItem[]
  created_at: string
  updated_at: string
}

/** One production match from POST /partner/production-matches/. */
export interface ProductionMatch {
  shopId: number
  name: string
  slug: string | null
  location: string | null
  productionCost: number | null
  priceAvailable: boolean
  priceStatus: string
  eligible: boolean
  ineligibleReason: string | null
  turnaroundLabel: string | null
  recommended: boolean
  notes: string[]
}

export interface AdminUserRow {
  id: number
  name: string
  email: string
  username: string
  phone: string
  role: Role
  role_label: string
  is_active: boolean
  is_staff: boolean
  is_superuser: boolean
  is_system_account: boolean
  is_email_verified: boolean
  is_phone_verified: boolean
  manager_verified: boolean
  broker_profile_active: boolean
  manager_speciality: string
  city: string
  verification_status: VerificationStatus | null
  shops: Array<{ id: number; name: string; slug: string; is_active: boolean; is_public: boolean; status: string }>
  date_joined: string
  last_login: string | null
}

export interface AdminAuditEntry {
  action?: string
  reason?: string
  message?: string
  at: string | null
  actor_name: string
  actor_id: number | null
  [key: string]: unknown
}

export interface AdminUserProfileBlock {
  bio: string
  avatar: string
  phone: string
  phone_verified_at: string | null
  address: string
  city: string
  state: string
  country: string
  postal_code: string
  is_system_account: boolean
  manager_verified: boolean
  manager_verified_at: string | null
  manager_speciality: string
  manager_business_name: string
  manager_public_opt_in: boolean
  accepts_new_jobs: boolean
  max_concurrent_jobs: number | null
}

export interface AdminUserDetail extends Omit<AdminUserRow, 'shops'> {
  first_name: string
  last_name: string
  partner_profile_enabled: boolean
  preferred_language: string
  roles: unknown[]
  primary_role: string
  capabilities: Record<string, boolean>
  capability_overrides: Record<string, unknown>
  profile: AdminUserProfileBlock
  shops: AdminShopRow[]
  quote_requests: Array<Record<string, unknown>>
  quotes: Array<Record<string, unknown>>
  managed_jobs: Array<Record<string, unknown>>
  payments: Array<Record<string, unknown>>
  payouts: Array<Record<string, unknown>>
  can_toggle_broker_active: boolean
  audit_history: AdminAuditEntry[]
}

export interface AdminManagerRow {
  id: number
  user_id: number
  name: string
  email: string
  phone: string
  city: string
  speciality: string
  status: 'pending' | 'verified' | 'rejected'
  manager_verified: boolean
  manager_verified_at: string | null
  broker_profile_active: boolean
  last_decision: AdminAuditEntry | null
}

export interface AdminShopRow {
  id: number
  name: string
  slug: string
  owner_id: number
  owner_email: string
  city: string
  is_active: boolean
  is_public: boolean
  is_confirmed: boolean
  status: 'pending' | 'verified' | 'rejected'
  next_step: string
  missing_steps: string[]
  last_decision: AdminAuditEntry | null
}

export interface AdminDisputeRow {
  job_id: number
  code: string
  title: string
  status: string
  payment_status: string
  exception_status: string
  dispute_open: boolean
  disputed_at: string | null
  payout_hold: boolean
  amounts: Record<string, number | string>
  reason: string
  client: string
  manager: string
  shop: string
  updated_at: string
}

export interface AdminPaymentRow {
  id: number
  reference: string
  status: string
  status_label: string
  state: string
  state_label: string
  method: string
  method_label: string
  provider: string
  amount: number
  currency: string
  expected_amount: number | null
  received_amount: number | null
  account_reference: string
  mpesa_receipt_number: string
  payer_name: string
  payer_email: string
  quote_reference: string
  quote_request_reference: string
  managed_job_reference?: string
  created_at?: string
  [key: string]: unknown
}

export interface AdminDashboardPayload {
  counts: {
    users: number
    shops: number
    calculator_drafts: number
    quote_requests: number
    quotes: number
    managed_jobs: number
    job_assignments: number
    job_files: number
    payments: number
    notifications: number
  }
  analytics: { status: string; detail: string }
}

export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface ApiError {
  status: number
  code: string | null
  message: string
  fields: Record<string, string[]> | null
}
