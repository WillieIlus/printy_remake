<script setup lang="ts">
import { computed } from 'vue'
import type { QuoteFinancials } from '~/types'
import { formatKes } from '~/utils/format'

const props = defineProps<{
  financials: QuoteFinancials
  /** Manager view reveals shop cost, markup and payouts. Never shown to buyers. */
  revealInternal?: boolean
}>()

const rows = computed(() => {
  const list: Array<{ label: string; value: string; strong?: boolean; muted?: boolean }> = []
  if (props.revealInternal && props.financials.shop_total != null) {
    list.push({ label: 'Shop production', value: formatKes(props.financials.shop_total) })
  }
  list.push({ label: 'Subtotal', value: formatKes(props.financials.subtotal) })
  if (props.revealInternal && props.financials.manager_markup != null) {
    list.push({ label: 'Manager markup', value: formatKes(props.financials.manager_markup) })
  }
  if (props.revealInternal && props.financials.printy_fee != null) {
    list.push({ label: 'Printy fee', value: formatKes(props.financials.printy_fee), muted: true })
  }
  if (props.financials.delivery_fee) {
    list.push({ label: 'Delivery', value: formatKes(props.financials.delivery_fee) })
  }
  return list
})
</script>

<template>
  <div class="neu-inset p-4">
    <p class="label-caps mb-3">Price breakdown</p>
    <dl class="space-y-2">
      <div v-for="row in rows" :key="row.label" class="flex items-center justify-between text-sm">
        <dt :class="row.muted ? 'text-muted' : 'text-ink-2'">{{ row.label }}</dt>
        <dd class="font-semibold text-ink">{{ row.value }}</dd>
      </div>
      <div class="mt-3 flex items-center justify-between border-t border-line pt-3">
        <dt class="text-sm font-bold text-ink">Buyer total</dt>
        <dd class="text-lg font-bold text-brand">{{ formatKes(financials.client_total) }}</dd>
      </div>
    </dl>
    <p v-if="!revealInternal" class="mt-2 text-[11px] text-muted">
      Final price is confirmed by your manager inside the Job Ticket.
    </p>
  </div>
</template>
