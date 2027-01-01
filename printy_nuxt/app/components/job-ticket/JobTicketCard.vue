<script setup lang="ts">
import type { JobTicket } from '~/types'
import { computed } from 'vue'
import StatusBadge from '~/components/shared/StatusBadge.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'

const props = defineProps<{ ticket: JobTicket; to?: string }>()

const href = computed(() => props.to ?? null)
const stage = computed(() => props.ticket.current_stage)
</script>

<template>
  <component
    :is="href ? 'NuxtLink' : 'div'"
    :to="href || undefined"
    class="neu-raised-sm block p-4 transition hover:shadow-raised"
  >
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="text-xs font-bold text-brand">{{ ticket.reference }}</p>
        <p class="mt-0.5 truncate text-sm font-bold text-ink">{{ ticket.title }}</p>
        <p class="mt-0.5 truncate text-xs text-muted">
          {{ ticket.buyer?.first_name }} {{ ticket.buyer?.last_name }}
        </p>
      </div>
      <div class="flex shrink-0 flex-col items-end gap-1.5">
        <StatusBadge :status="ticket.status" />
        <BaseBadge v-if="ticket.payment" :tone="ticket.payment.status === 'paid' ? 'success' : 'warning'">
          {{ ticket.payment.status === 'paid' ? 'Paid' : 'Unpaid' }}
        </BaseBadge>
      </div>
    </div>

    <div class="mt-3 flex items-center justify-between border-t border-line pt-3 text-[11px] font-semibold text-muted">
      <span class="capitalize">Stage {{ stage }}</span>
      <span>{{ ticket.stage_percent }}% · {{ ticket.next_action?.label ?? 'No action' }}</span>
    </div>
  </component>
</template>
