import { describe, expect, it } from 'vitest'
import { paymentOutcome, paymentStateLabel } from '../app/utils/payment'

describe('payment outcome safety', () => {
  it('shows Paid only for a server-confirmed payment', () => {
    const outcome = paymentOutcome({ status: 'paid', state: 'paid', is_paid: true, amount: '990.00', received_amount: '990.00', mpesa_receipt_number: 'RECEIPT1' })
    expect(outcome.key).toBe('paid')
    expect(outcome.money).toBe('confirmed')
    expect(outcome.canRetry).toBe(false)
    expect(outcome.detail).toContain('KES 990')
    expect(outcome.detail).toContain('RECEIPT1')
  })

  it('keeps an STK request awaiting confirmation and blocks another payment', () => {
    const outcome = paymentOutcome({ status: 'processing', state: 'awaiting_confirmation', is_paid: false })
    expect(outcome.key).toBe('awaiting')
    expect(outcome.canRetry).toBe(false)
    expect(outcome.money).toBe('not_confirmed')
    expect(outcome.nextStep).toContain('Do not start another payment')
  })

  it('explains a wrong amount without calling it paid or allowing a retry', () => {
    const outcome = paymentOutcome({ status: 'needs_review', state: 'awaiting_confirmation', expected_amount: '2351.00', received_amount: '1.00', review_required: true })
    expect(outcome.key).toBe('review')
    expect(outcome.canRetry).toBe(false)
    expect(outcome.money).toBe('may_have_moved')
    expect(outcome.detail).toContain('KES 1')
    expect(outcome.detail).toContain('KES 2,351')
    expect(outcome.nextStep).toContain('Do not make another payment')
  })

  it('lets review override an earlier paid flag after a second debit', () => {
    const outcome = paymentOutcome({ status: 'paid', state: 'paid', is_paid: true, review_required: true, latest_stk: { status: 'needs_review' }, amount: '990.00' })
    expect(outcome.key).toBe('review')
    expect(outcome.key).not.toBe('paid')
    expect(outcome.canRetry).toBe(false)
  })

  it('handles cancelled, failed, insufficient-funds and timeout outcomes honestly', () => {
    expect(paymentOutcome({ status: 'cancelled', state: 'cancelled' }).key).toBe('cancelled')
    expect(paymentOutcome({ status: 'failed', state: 'failed' }).key).toBe('failed')
    const insufficient = paymentOutcome({ status: 'failed', state: 'failed', latest_stk: { message: 'The balance is insufficient for this transaction' } })
    expect(insufficient.key).toBe('insufficient')
    expect(insufficient.money).toBe('not_confirmed')
    expect(paymentOutcome({ status: 'expired', state: 'timed_out' }).key).toBe('timeout')
    expect(paymentOutcome({ status: 'failed', state: 'failed', latest_stk: { message: 'DS timeout' } }).key).toBe('timeout')
  })

  it('handles a fresh payment and an unknown server state fail-closed', () => {
    expect(paymentOutcome({ status: 'pending', state: 'not_started' }).key).toBe('not_started')
    const unknown = paymentOutcome({ status: 'mystery', state: 'mystery' })
    expect(unknown.key).toBe('unknown')
    expect(unknown.canRetry).toBe(false)
  })

  it('keeps a dashboard review distinct from an ordinary pending confirmation', () => {
    const outcome = paymentOutcome({ payment_status: 'confirmed', payment_state: 'awaiting_confirmation', payment_review_required: true, payment_confirmed: false })
    expect(outcome.key).toBe('review')
    expect(outcome.canRetry).toBe(false)
    expect(outcome.money).toBe('may_have_moved')
  })

  it('accepts dashboard payment projections without confusing job status with payment status', () => {
    const pending = paymentOutcome({ status: 'completed', payment_status: 'confirmed', payment_state: 'awaiting_confirmation', payment_confirmed: false })
    expect(pending.key).toBe('awaiting')
    expect(paymentStateLabel({ payment_state: 'awaiting_confirmation' })).toBe('Awaiting M-Pesa confirmation')
    expect(paymentOutcome({ payment_status: 'confirmed', payment_state: 'paid', payment_confirmed: true }).key).toBe('paid')
  })
})
