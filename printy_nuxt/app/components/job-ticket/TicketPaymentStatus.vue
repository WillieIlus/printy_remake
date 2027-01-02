<script setup lang="ts">
import { computed } from 'vue'
import type { JobTicket } from '~/types'
import { formatKes } from '~/utils/format'

/**
 * The design's payment-state ladder, per viewer (screens 22/23/24):
 * the buyer sees the M-Pesa steps, the manager sees verification states
 * (informational only — no "mark as paid" exists), the printer sees only
 * the production release status — never buyer payment details.
 */
const props = defineProps<{ ticket: JobTicket; context: 'buyer' | 'manager' | 'printer' }>()

const payment = computed(() => props.ticket.payment)
const stage = computed(() => props.ticket.current_stage)

const paid = computed(() => {
  const status = payment.value?.status
  return stage.value !== 'payment' && ['paid'].includes(status ?? '')
})

const amount = computed(() => {
  const total = props.ticket.quote?.financials?.client_total ?? payment.value?.amount ?? null
  return total != null && total > 0 ? formatKes(total) : null
})

/** Ordered states with the current one flagged. */
type RowState = 'done' | 'current' | 'waiting' | 'failed'
const states = computed<Array<{ label: string; state: RowState }>>(() => {
  if (props.context === 'printer') {
    const released = stage.value !== 'payment'
    const confirmed = paid.value || stage.value !== 'payment'
    return [
      { label: 'Awaiting payment confirmation', state: !confirmed ? 'current' : 'done' },
      { label: 'Payment confirmed — awaiting assignment release', state: !confirmed ? 'waiting' : released ? 'done' : 'current' },
      { label: 'Work released for production', state: released ? 'done' : 'waiting' },
    ]
  }
  if (props.context === 'buyer') {
    if (paid.value) {
      return [
        { label: 'Awaiting payment', state: 'done' },
        { label: 'Payment processing — confirming with M-Pesa', state: 'done' },
        { label: 'Payment confirmed — receipt issued', state: 'done' },
      ]
    }
    const processing = ['initiated', 'pending', 'under_review'].includes(payment.value?.status ?? '')
    return [
      { label: 'Awaiting payment — you are here', state: processing ? 'done' : 'current' },
      { label: 'Payment processing — confirming with M-Pesa', state: processing ? 'current' : 'waiting' },
      { label: 'Payment confirmed — receipt issued', state: 'waiting' },
    ]
  }
  // Manager: verification states (informational only).
  if (paid.value) {
    return [
      { label: 'Awaiting buyer payment', state: 'done' },
      { label: 'Payment processing', state: 'done' },
      { label: 'Payment confirmed', state: 'done' },
    ]
  }
  const failed = payment.value?.status === 'failed'
  const processing = ['initiated', 'pending', 'under_review'].includes(payment.value?.status ?? '')
  const rows: Array<{ label: string; state: RowState }> = [
    { label: 'Awaiting buyer payment', state: processing ? 'done' : 'current' },
    { label: 'Payment processing', state: processing ? 'current' : 'waiting' },
    { label: 'Payment confirmed', state: 'waiting' },
  ]
  if (failed) rows.push({ label: 'Payment requires review', state: 'failed' })
  return rows
})

const reference = computed(() => {
  if (payment.value?.mpesa_receipt) return payment.value.mpesa_receipt
  if (paid.value) return payment.value?.reference ?? 'Confirmed'
  return props.context === 'buyer' ? 'Issued after confirmation' : 'Pending — issued on confirmation'
})
</script>

<template>
  <div>
    <dl class="space-y-2.5 text-xs">
      <div class="flex items-baseline justify-between gap-3 border-b border-line pb-2">
        <dt class="text-muted">Amount due</dt>
        <dd class="font-bold tabular-nums">{{ amount ?? '—' }}</dd>
      </div>
      <div class="flex items-baseline justify-between gap-3 border-b border-line pb-2">
        <dt class="text-muted">Payment reference</dt>
        <dd class="font-semibold tabular-nums">{{ reference }}</dd>
      </div>
      <div
        v-if="context !== 'printer' && payment?.paid_at"
        class="flex items-baseline justify-between gap-3 border-b border-line pb-2"
      >
        <dt class="text-muted">Paid at</dt>
        <dd class="font-semibold">{{ payment.paid_at.slice(0, 10) }}</dd>
      </div>
    </dl>

    <p class="label-caps mt-4 mb-2 text-[10px]">
      {{ context === 'printer' ? 'Production release status' : 'Payment states' }}
    </p>
    <ul class="space-y-1.5">
      <li
        v-for="s in states"
        :key="s.label"
        class="flex items-center gap-2 text-xs"
      >
        <span
          :class="[
            'flex h-4 w-4 flex-none items-center justify-center rounded-full',
            s.state === 'done'
              ? 'bg-success text-white'
              : s.state === 'current'
                ? 'bg-brand text-white'
                : s.state === 'failed'
                  ? 'bg-danger text-white'
                  : 'border border-line text-label',
          ]"
        >
          <span v-if="s.state === 'done'" class="text-[9px] font-bold">✓</span>
          <span v-else-if="s.state === 'current'" class="text-[8px] font-bold">●</span>
          <span v-else-if="s.state === 'failed'" class="text-[9px] font-bold">!</span>
        </span>
        <span
          :class="
            s.state === 'waiting'
              ? 'text-muted'
              : s.state === 'failed'
                ? 'font-semibold text-danger'
                : 'font-semibold text-ink-2'
          "
        >
          {{ s.label }}
        </span>
      </li>
    </ul>
  </div>
</template>
