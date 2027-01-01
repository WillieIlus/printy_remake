<script setup lang="ts">
import { computed } from 'vue'
import type { JobTicket } from '~/types'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import { formatDateTime } from '~/utils/format'

const props = defineProps<{ ticket: JobTicket }>()

interface Step {
  key: string
  label: string
  state: 'done' | 'current' | 'waiting'
  at: string | null
  actor?: string
}

const steps = computed<Step[]>(() => {
  const p = props.ticket.production
  const d = props.ticket.delivery
  const qc = p?.qc_approved_at
  const auth = p?.dispatch_authorised_at
  const dispatched = d?.dispatched_at
  const received = p?.received_confirmed_at

  return [
    {
      key: 'qc',
      label: 'Quality approved by manager',
      state: qc ? 'done' : 'current',
      at: qc ? formatDateTime(qc) : null,
      actor: p?.qc_approved_by ? `${p.qc_approved_by.first_name} ${p.qc_approved_by.last_name}` : undefined,
    },
    {
      key: 'authorised',
      label: 'Dispatch authorised by manager',
      state: auth ? 'done' : qc ? 'current' : 'waiting',
      at: auth ? formatDateTime(auth) : null,
      actor: p?.dispatch_authorised_by
        ? `${p.dispatch_authorised_by.first_name} ${p.dispatch_authorised_by.last_name}`
        : undefined,
    },
    {
      key: 'dispatched',
      label: 'Physically dispatched by printer',
      state: dispatched ? 'done' : auth ? 'current' : 'waiting',
      at: dispatched ? formatDateTime(dispatched) : null,
      actor: p?.dispatched_by ? `${p.dispatched_by.first_name} ${p.dispatched_by.last_name}` : undefined,
    },
    {
      key: 'out',
      label: 'Out for delivery',
      state: dispatched ? 'done' : 'waiting',
      at: dispatched ? formatDateTime(dispatched) : null,
    },
    {
      key: 'received',
      label: 'Delivered — buyer confirms receipt',
      state: received ? 'done' : dispatched ? 'current' : 'waiting',
      at: received ? formatDateTime(received) : null,
      actor: p?.received_confirmed_by
        ? `${p.received_confirmed_by.first_name} ${p.received_confirmed_by.last_name}`
        : undefined,
    },
  ]
})
</script>

<template>
  <ol class="space-y-3">
    <li v-for="step in steps" :key="step.key" class="flex items-start gap-3">
      <span
        :class="[
          'mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold',
          step.state === 'done'
            ? 'border-success bg-success text-white'
            : step.state === 'current'
              ? 'border-brand bg-brand text-white'
              : 'border-line-2 bg-surface text-muted',
        ]"
        aria-hidden="true"
      >
        {{ step.state === 'done' ? '✓' : step.state === 'current' ? '●' : '○' }}
      </span>
      <div class="min-w-0 flex-1">
        <p
          :class="[
            'text-sm',
            step.state === 'waiting' ? 'font-medium text-muted' : 'font-semibold text-ink',
          ]"
        >
          {{ step.label }}
        </p>
        <p v-if="step.at" class="text-[11px] text-muted">{{ step.at }}</p>
        <BaseBadge v-if="step.actor" class="mt-1" tone="neutral">{{ step.actor }}</BaseBadge>
      </div>
    </li>
  </ol>
</template>
