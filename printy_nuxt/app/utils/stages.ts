import type {
  CanonicalStage,
  JobStatus,
  PaymentStatus,
  StageProgress,
  StageState,
} from '~/types'

/**
 * Stage-mapping layer.
 *
 * The backend owns a rich internal state machine (quote → paid → assignment →
 * production activities → QC → dispatch → handover). Customers see exactly five
 * stages: Quote, Payment, Artwork, Production, Delivery. This module is the only
 * place that maps backend state onto those five stages, so no screen can invent
 * a sixth top-level stage.
 *
 * The server may also send an explicit `stages` array; when it does we trust it
 * (the backend is the authority) and only normalise the shape.
 */

export const STAGE_ORDER: CanonicalStage[] = [
  'quote',
  'payment',
  'artwork',
  'production',
  'delivery',
]

export const STAGE_LABELS: Record<CanonicalStage, string> = {
  quote: 'Quote',
  payment: 'Payment',
  artwork: 'Artwork',
  production: 'Production',
  delivery: 'Delivery',
}

export const STAGE_INDEX: Record<CanonicalStage, number> = {
  quote: 1,
  payment: 2,
  artwork: 3,
  production: 4,
  delivery: 5,
}

/**
 * Backend `ManagedJob.status` (jobs.models.ManagedJobStatus) → the canonical
 * stage it belongs to. The server's own ticket projection wins whenever it
 * sends one; this map only powers the local fallback.
 */
const STATUS_TO_STAGE: Record<JobStatus, CanonicalStage> = {
  draft: 'quote',
  quoted: 'quote',
  awaiting_payment: 'payment',
  payment_confirmed: 'artwork',
  assigned: 'production',
  in_production: 'production',
  finishing: 'production',
  ready: 'delivery',
  delivered: 'delivery',
  completed: 'delivery',
  cancelled: 'quote',
  disputed: 'production',
}

export function stageForStatus(status: JobStatus | null | undefined): CanonicalStage {
  if (!status) return 'quote'
  return STATUS_TO_STAGE[status] ?? 'quote'
}

export function isStageComplete(state: StageState): boolean {
  return state === 'complete'
}

export function stageStateProgress(state: StageState): number {
  switch (state) {
    case 'complete':
      return 100
    case 'in_progress':
      return 40
    case 'blocked':
      return 0
    default:
      return 0
  }
}

/**
 * Derive the five canonical stage summaries from a JobTicket's real fields.
 * Used when the backend does not send a precomputed `stages` array.
 */
export function deriveStages(ticket: {
  status: JobStatus
  quote?: { status: string } | null
  payment?: { status: PaymentStatus } | null
  artwork?: {
    handover: { approved_version: number | null; printer_confirmed_at: string | null }
  } | null
  production?: {
    activities: { key: string; state: string }[]
    qc_approved_at: string | null
  } | null
  delivery?: { dispatched_at: string | null; delivered_at: string | null } | null
}): StageProgress[] {
  const quoteSent = ticket.quote?.status === 'sent' || ticket.status !== 'draft'
  const quoteAccepted = ticket.quote?.status === 'accepted'
  const paid = ticket.payment?.status === 'paid'
  const artworkApproved = ticket.artwork?.handover.approved_version != null
  const printerConfirmed =
    ticket.artwork?.handover.printer_confirmed_at != null || paid
  const qcApproved = ticket.production?.qc_approved_at != null
  const dispatched = ticket.delivery?.dispatched_at != null
  const delivered = ticket.delivery?.delivered_at != null

  const quoteState: StageState = quoteAccepted
    ? 'complete'
    : quoteSent
      ? 'in_progress'
      : 'not_started'
  const paymentState: StageState = paid
    ? 'complete'
    : quoteAccepted
      ? 'in_progress'
      : 'not_started'
  const artworkState: StageState = artworkApproved
    ? 'complete'
    : printerConfirmed
      ? 'complete'
      : paid
        ? 'in_progress'
        : 'not_started'
  const productionState: StageState = qcApproved
    ? 'complete'
    : paid
      ? 'in_progress'
      : 'not_started'
  const deliveryState: StageState = delivered
    ? 'complete'
    : dispatched
      ? 'in_progress'
      : qcApproved
        ? 'in_progress'
        : 'not_started'

  const states: Record<CanonicalStage, StageState> = {
    quote: quoteState,
    payment: paymentState,
    artwork: artworkState,
    production: productionState,
    delivery: deliveryState,
  }

  return STAGE_ORDER.map((key) => ({
    key,
    label: STAGE_LABELS[key],
    state: states[key],
    percent: stageStateProgress(states[key]),
    summary: summaryFor(key, states[key]),
    time_taken: null,
    estimated_remaining: null,
    started_at: null,
    expected_completion: null,
    current_activity: null,
    next_activity: null,
    activities: [],
  }))
}

function summaryFor(key: CanonicalStage, state: StageState): string | null {
  if (state === 'complete') return 'Complete'
  if (state === 'not_started') return 'Not started'
  if (state === 'blocked') return 'Blocked'
  switch (key) {
    case 'quote':
      return 'With manager'
    case 'payment':
      return 'Awaiting payment'
    case 'artwork':
      return 'In review'
    case 'production':
      return 'In production'
    case 'delivery':
      return 'In delivery'
  }
}

export function nextStage(stages: StageProgress[]): CanonicalStage {
  const firstOpen = stages.find((s) => s.state !== 'complete')
  return firstOpen?.key ?? 'delivery'
}

export function overallProgress(stages: StageProgress[]): number {
  if (!stages.length) return 0
  const total = stages.reduce((sum, s) => sum + s.percent, 0)
  return Math.round(total / stages.length)
}

export function stageLabel(key: CanonicalStage): string {
  return STAGE_LABELS[key]
}
