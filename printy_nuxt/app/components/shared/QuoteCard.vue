<script setup lang="ts">
import type { Quote } from '~/types'
import StatusBadge from './StatusBadge.vue'
import PriceBreakdown from './PriceBreakdown.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import { formatDate } from '~/utils/format'

defineProps<{ quote: Quote; revealInternal?: boolean }>()
</script>

<template>
  <article class="neu-raised p-4 sm:p-5">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p class="eyebrow">Quote</p>
        <h3 class="mt-1 text-base font-bold text-ink">{{ quote.item.product }}</h3>
        <p class="text-xs text-muted">
          {{ quote.item.quantity }} pcs
          <template v-if="quote.item.size"> · {{ quote.item.size }}</template>
          <template v-if="quote.item.paper"> · {{ quote.item.paper }}</template>
          <template v-if="quote.item.gsm"> {{ quote.item.gsm }}</template>
        </p>
      </div>
      <StatusBadge :status="quote.status" />
    </div>

    <div class="mt-3 flex flex-wrap gap-1.5">
      <BaseBadge v-if="quote.speed_tier" tone="neutral">{{ quote.speed_tier }}</BaseBadge>
      <BaseBadge v-if="quote.due_date" tone="neutral">Due {{ formatDate(quote.due_date) }}</BaseBadge>
      <BaseBadge v-if="quote.manager" tone="neutral">
        {{ quote.manager.first_name }} {{ quote.manager.last_name }}
      </BaseBadge>
    </div>

    <div class="mt-4">
      <PriceBreakdown :financials="quote.financials" :reveal-internal="revealInternal" />
    </div>

    <slot />
  </article>
</template>
