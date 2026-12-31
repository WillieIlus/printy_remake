import { describe, expect, it } from 'vitest'
import {
  deriveStages,
  nextStage,
  overallProgress,
  stageForStatus,
  STAGE_LABELS,
  STAGE_ORDER,
} from '~/utils/stages'

describe('the canonical five stages', () => {
  it('exposes exactly Quote, Payment, Artwork, Production, Delivery', () => {
    expect(STAGE_ORDER).toEqual(['quote', 'payment', 'artwork', 'production', 'delivery'])
    expect(Object.keys(STAGE_LABELS)).toHaveLength(5)
  })
})

describe('stageForStatus', () => {
  it('maps real ManagedJobStatus values onto the five stages', () => {
    expect(stageForStatus('draft')).toBe('quote')
    expect(stageForStatus('quoted')).toBe('quote')
    expect(stageForStatus('awaiting_payment')).toBe('payment')
    expect(stageForStatus('payment_confirmed')).toBe('artwork')
    expect(stageForStatus('assigned')).toBe('production')
    expect(stageForStatus('in_production')).toBe('production')
    expect(stageForStatus('finishing')).toBe('production')
    expect(stageForStatus('ready')).toBe('delivery')
    expect(stageForStatus('delivered')).toBe('delivery')
    expect(stageForStatus('completed')).toBe('delivery')
  })

  it('falls back to Quote for unknown or missing statuses', () => {
    expect(stageForStatus(null)).toBe('quote')
    expect(stageForStatus('not-a-status' as never)).toBe('quote')
  })
})

describe('deriveStages (server stages absent)', () => {
  it('starts everything at not_started for a draft job', () => {
    const stages = deriveStages({ status: 'draft' })
    expect(stages).toHaveLength(5)
    expect(stages.every((s) => s.state === 'not_started')).toBe(true)
  })

  it('marks quote complete and payment in progress after acceptance', () => {
    const stages = deriveStages({
      status: 'awaiting_payment',
      quote: { status: 'accepted' },
    })
    expect(stages.find((s) => s.key === 'quote')?.state).toBe('complete')
    expect(stages.find((s) => s.key === 'payment')?.state).toBe('in_progress')
  })

  it('completes delivery once delivery.delivered_at is set', () => {
    const stages = deriveStages({
      status: 'delivered',
      payment: { status: 'paid' },
      production: { activities: [], qc_approved_at: '2026-01-01T00:00:00Z' },
      delivery: { dispatched_at: '2026-01-02T00:00:00Z', delivered_at: '2026-01-03T00:00:00Z' },
    })
    expect(stages.find((s) => s.key === 'delivery')?.state).toBe('complete')
    expect(stages.find((s) => s.key === 'delivery')?.percent).toBe(100)
  })
})

describe('nextStage / overallProgress', () => {
  it('returns the first stage that is not complete', () => {
    const stages = deriveStages({
      status: 'awaiting_payment',
      quote: { status: 'accepted' },
    })
    expect(nextStage(stages)).toBe('payment')
  })

  it('averages stage percentages', () => {
    const stages = deriveStages({
      status: 'delivered',
      payment: { status: 'paid' },
      production: { activities: [], qc_approved_at: '2026-01-01T00:00:00Z' },
      delivery: { dispatched_at: '2026-01-02T00:00:00Z', delivered_at: '2026-01-03T00:00:00Z' },
    })
    const quote = stages.find((s) => s.key === 'quote')
    expect(quote?.percent).toBeGreaterThanOrEqual(40)
    expect(overallProgress(stages)).toBeGreaterThan(40)
  })
})
