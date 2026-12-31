<script setup lang="ts">
import type { JobTicket } from '~/types'
import StatusBadge from '~/components/shared/StatusBadge.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'

defineProps<{ ticket: JobTicket; context?: 'buyer' | 'manager' | 'printer' | 'admin' }>()
</script>

<template>
  <header class="neu-raised mb-4 p-4 sm:p-5">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="eyebrow">Job Ticket</p>
        <h1 class="mt-1 text-xl font-bold tracking-tight text-ink sm:text-2xl">
          {{ ticket.reference }}
        </h1>
        <p class="mt-1 text-sm font-semibold text-ink-2">{{ ticket.title }}</p>
        <p class="mt-1 text-xs text-muted">
          {{ ticket.quantity }} × {{ ticket.title }}
          <template v-if="context === 'buyer'"> · Manager: {{ ticket.manager?.first_name }} {{ ticket.manager?.last_name }}</template>
          <template v-else-if="context === 'manager'"> · Client: {{ ticket.buyer?.first_name }} {{ ticket.buyer?.last_name }}</template>
          <template v-else-if="context === 'printer'"> · Via {{ ticket.manager?.first_name }} {{ ticket.manager?.last_name }}, Print Manager</template>
        </p>
      </div>
      <div class="flex flex-col items-end gap-2">
        <StatusBadge :status="ticket.status" />
        <BaseBadge v-if="ticket.due_date" tone="neutral">
          Due {{ new Date(ticket.due_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }}
        </BaseBadge>
      </div>
    </div>

    <div v-if="ticket.specifications && Object.keys(ticket.specifications).length" class="mt-4 flex flex-wrap gap-2">
      <span
        v-for="(value, key) in ticket.specifications"
        :key="key"
        class="neu-inset-sm px-2.5 py-1 text-[11px] font-semibold text-ink-2"
      >
        {{ key }}: {{ value ?? '—' }}
      </span>
    </div>
  </header>
</template>
