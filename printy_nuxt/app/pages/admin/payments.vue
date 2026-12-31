<script setup lang="ts">
import { onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import SearchBar from '~/components/shared/SearchBar.vue'
import { useAdminStore } from '~/stores/admin'
import { useToastStore } from '~/stores/toast'
import { formatKes } from '~/utils/format'
import type { AdminPaymentRow } from '~/types'

definePageMeta({ layout: 'app', role: 'admin' })

const admin = useAdminStore()
const toast = useToastStore()
const query = ref('')
const reviewing = ref<AdminPaymentRow | null>(null)
const resolution = ref<'confirm_paid' | 'mark_failed'>('confirm_paid')
const reason = ref('')
const receiptNumber = ref('')
const amount = ref('')

onMounted(() => admin.fetchPayments())

function load() {
  admin.fetchPayments({ search: query.value.trim() || undefined })
}

function openReview(payment: AdminPaymentRow) {
  reviewing.value = payment
  resolution.value = 'confirm_paid'
  reason.value = ''
  receiptNumber.value = payment.mpesa_receipt_number || ''
  amount.value = ''
}

async function submitReview() {
  if (!reviewing.value) return
  try {
    await admin.resolvePaymentReview(reviewing.value.id, {
      resolution: resolution.value,
      reason: reason.value,
      receipt_number: receiptNumber.value || undefined,
      amount: amount.value || undefined,
    })
    toast.success('Payment review recorded')
    reviewing.value = null
    await admin.fetchPayments()
  } catch (err) {
    toast.error('Review failed', (err as Error).message)
  }
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Payments</h1>
    <p class="mt-1.5 text-sm text-muted">
      Payment monitoring. A payment counts only once the backend verifies it —
      STK prompts that never resolve land in the review queue.
    </p>

    <RaisedSurface class="mt-6 p-4">
      <SearchBar v-model="query" placeholder="Search receipt, reference, payer…" @keyup.enter="load" />
    </RaisedSurface>

    <div class="mt-4">
      <BaseSkeleton v-if="admin.loading" :lines="6" />
      <BaseErrorState v-else-if="admin.error" :message="admin.error" @retry="load" />
      <BaseEmptyState v-else-if="!admin.payments.length" title="No payments" message="Payments appear once buyers pay." />
      <div v-else class="space-y-3">
        <RaisedSurface v-for="payment in admin.payments" :key="payment.id" class="p-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-xs font-bold text-brand">{{ payment.reference }}</p>
              <p class="text-sm font-bold">{{ payment.payer_name || payment.payer_email }}</p>
              <p class="text-xs text-muted">
                {{ payment.method_label || payment.method }}
                <template v-if="payment.quote_request_reference"> · {{ payment.quote_request_reference }}</template>
                <template v-if="payment.mpesa_receipt_number"> · Receipt {{ payment.mpesa_receipt_number }}</template>
              </p>
            </div>
            <div class="flex items-center gap-3">
              <p class="text-base font-bold">{{ formatKes(payment.amount) }}</p>
              <BaseBadge :tone="payment.status === 'paid' ? 'success' : payment.status === 'needs_review' ? 'warning' : 'neutral'">
                {{ payment.status_label || payment.status }}
              </BaseBadge>
              <BaseButton
                v-if="payment.status === 'needs_review'"
                size="sm"
                variant="brand"
                @click="openReview(payment)"
              >
                Resolve
              </BaseButton>
            </div>
          </div>

          <InsetSurface v-if="reviewing?.id === payment.id" class="mt-3 p-4">
            <p class="label-caps mb-3">Resolve review (audited)</p>
            <div class="flex flex-wrap gap-2">
              <button
                class="neu-btn px-3 py-2 text-xs font-bold"
                :class="resolution === 'confirm_paid' ? 'text-success' : 'text-muted'"
                type="button"
                @click="resolution = 'confirm_paid'"
              >
                Confirm paid
              </button>
              <button
                class="neu-btn px-3 py-2 text-xs font-bold"
                :class="resolution === 'mark_failed' ? 'text-danger' : 'text-muted'"
                type="button"
                @click="resolution = 'mark_failed'"
              >
                Mark failed
              </button>
            </div>
            <div v-if="resolution === 'confirm_paid'" class="mt-3 grid gap-3 sm:grid-cols-2">
              <label class="text-xs font-semibold text-muted">
                M-Pesa receipt
                <input
                  v-model="receiptNumber"
                  class="neu-inset-sm mt-1 w-full px-3 py-2 text-sm font-bold text-ink outline-none"
                  placeholder="e.g. SBK41YZ2"
                />
              </label>
              <label class="text-xs font-semibold text-muted">
                Amount (if it differs)
                <input
                  v-model="amount"
                  class="neu-inset-sm mt-1 w-full px-3 py-2 text-sm font-bold text-ink outline-none"
                  inputmode="decimal"
                  placeholder="KES"
                />
              </label>
            </div>
            <label class="mt-3 block text-xs font-semibold text-muted">
              Decision reason
              <textarea
                v-model="reason"
                rows="2"
                class="neu-inset-sm mt-1 w-full resize-none px-3 py-2 text-sm text-ink outline-none"
                placeholder="Recorded against the audit log"
              />
            </label>
            <div class="mt-3 flex justify-end gap-2">
              <BaseButton size="sm" variant="ghost" @click="reviewing = null">Cancel</BaseButton>
              <BaseButton size="sm" variant="brand" :loading="admin.saving" @click="submitReview">
                Record decision
              </BaseButton>
            </div>
          </InsetSurface>
        </RaisedSurface>
      </div>
    </div>
  </div>
</template>
