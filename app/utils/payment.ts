import { money as formatMoney } from './format'

export type PaymentOutcome = {
  key: 'not_started' | 'awaiting' | 'paid' | 'failed' | 'cancelled' | 'timeout' | 'insufficient' | 'review' | 'unknown'
  title: string
  detail: string
  nextStep: string
  money: 'confirmed' | 'not_confirmed' | 'may_have_moved' | 'not_started'
  canRetry: boolean
  tone: 'status-green' | 'status-amber' | 'status-red' | 'status-blue'
}

function present(value: unknown) {
  return value === null || value === undefined ? '' : String(value)
}

function providerMessage(payment: any) {
  return present(payment?.latest_stk?.message || payment?.result_desc || payment?.provider_message)
}

function hasReview(payment: any, status: string) {
  return status === 'needs_review' || payment?.review_required === true || payment?.payment_review_required === true || payment?.latest_stk?.status === 'needs_review'
}

/** Map only server-reported payment data to buyer-safe language and actions. */
export function paymentOutcome(payment: any): PaymentOutcome {
  const projection = payment?.payment_state !== undefined
  const status = present(projection ? payment?.payment_status : payment?.status).toLowerCase()
  const state = present(projection ? payment?.payment_state : payment?.state).toLowerCase()
  const message = providerMessage(payment).toLowerCase()
  const expected = payment?.expected_amount ?? payment?.amount
  const received = payment?.received_amount

  // Review wins over an earlier paid flag: a second debit may have arrived
  // after the first confirmation. Never turn that into a green Paid state.
  if (hasReview(payment, status)) {
    let detail = 'A successful callback could not be verified. Money may have moved, but Printy has not confirmed it.'
    if (received !== null && received !== undefined && expected !== null && expected !== undefined && Number(received) !== Number(expected)) {
      detail = `The server recorded ${formatMoney(received)} against an expected ${formatMoney(expected)}. The payment is not confirmed; money may still need reconciliation.`
    } else if (received !== null && received !== undefined) {
      detail = `The server recorded ${formatMoney(received)}, but has not verified the complete payment. Money may have moved.`
    }
    return {
      key: 'review', title: 'Payment under review', detail,
      nextStep: 'Do not make another payment. Contact Printy support for reconciliation.',
      money: 'may_have_moved', canRetry: false, tone: 'status-amber',
    }
  }

  if (status === 'paid' || state === 'paid' || payment?.is_paid === true) {
    const receipt = present(payment?.mpesa_receipt_number)
    return {
      key: 'paid', title: 'Payment confirmed',
      detail: `Printy confirmed ${formatMoney(received ?? payment?.amount)}${receipt ? ` with receipt ${receipt}` : ''}.`,
      nextStep: 'Track your order from this page and keep the receipt for your records.',
      money: 'confirmed', canRetry: false, tone: 'status-green',
    }
  }

  if (/insufficient|balance is insufficient|not enough funds/.test(message)) {
    return {
      key: 'insufficient', title: 'Insufficient funds',
      detail: 'M-Pesa reported insufficient funds. Printy has not confirmed a successful payment.',
      nextStep: 'Add funds or use another M-Pesa number, then try again. If you completed the prompt, contact support first.',
      money: 'not_confirmed', canRetry: true, tone: 'status-red',
    }
  }
  if (status === 'expired' || state === 'timed_out' || /timeout|timed out|ds timeout/.test(message)) {
    return {
      key: 'timeout', title: 'Payment timed out',
      detail: 'M-Pesa did not confirm a successful result before the timeout. No payment is confirmed.',
      nextStep: 'Check your M-Pesa messages before trying again; a late result may need review.',
      money: 'not_confirmed', canRetry: true, tone: 'status-red',
    }
  }
  if (status === 'cancelled' || state === 'cancelled') {
    return {
      key: 'cancelled', title: 'Payment cancelled',
      detail: 'M-Pesa cancelled this request. Printy has not confirmed any money as received.',
      nextStep: 'You can try again when you are ready.',
      money: 'not_confirmed', canRetry: true, tone: 'status-red',
    }
  }
  if (status === 'failed' || state === 'failed') {
    return {
      key: 'failed', title: 'Payment failed',
      detail: 'M-Pesa did not confirm a successful payment. Printy has not confirmed any money as received.',
      nextStep: 'Try again, or contact support if you completed the M-Pesa prompt.',
      money: 'not_confirmed', canRetry: true, tone: 'status-red',
    }
  }
  if (status === 'processing' || state === 'awaiting_confirmation') {
    return {
      key: 'awaiting', title: 'Awaiting M-Pesa confirmation',
      detail: 'The payment request is still being checked. Printy has not confirmed the money yet.',
      nextStep: 'Check your phone and enter your M-Pesa PIN. Do not start another payment while this is pending.',
      money: 'not_confirmed', canRetry: false, tone: 'status-amber',
    }
  }
  if (!status || status === 'pending' || status === 'initiated' || state === 'not_started') {
    return {
      key: 'not_started', title: 'Payment not started',
      detail: 'No M-Pesa request has been sent, so no payment has been confirmed.',
      nextStep: 'Enter your M-Pesa phone number and select Pay.',
      money: 'not_started', canRetry: true, tone: 'status-blue',
    }
  }
  return {
    key: 'unknown', title: 'Payment status unavailable',
    detail: 'Printy could not confirm this payment. Do not pay again until the status is checked.',
    nextStep: 'Refresh the page or contact support.',
    money: 'not_confirmed', canRetry: false, tone: 'status-amber',
  }
}

export function paymentStateLabel(payment: any) {
  const outcome = paymentOutcome(payment)
  return outcome.title
}
