<script setup lang="ts">
import type { JobTicket } from '~/types'
import { computed, resolveComponent } from 'vue'
import { useAuthStore } from '~/stores/auth'
import StatusBadge from '~/components/shared/StatusBadge.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import { timeAgo } from '~/utils/ago'
import { formatDateTime, formatKes } from '~/utils/format'

const props = defineProps<{ ticket: JobTicket; to?: string }>()

const auth = useAuthStore()
const linkComponent = resolveComponent('NuxtLink')
const href = computed(() => props.to ?? null)
const stage = computed(() => props.ticket.current_stage)

/** Absolute + relative timestamps (the design's "12:32 PM / 2h ago" pair). */
const when = computed(() => {
  const iso = props.ticket.created_at || props.ticket.updated_at || null
  return {
    absolute: iso ? formatDateTime(iso) : '',
    relative: timeAgo(iso),
  }
})

/**
 * The design's ticket cards: a left status strip + right-side action column.
 * Strip colour follows who owns the ball and how far the ticket is:
 * needs-me (red) → awaiting-others (soft) → production (orange) →
 * dispatch/delivery (green) → completed (ink).
 */
const isCompleted = computed(() => props.ticket.status === 'completed')
/** Red strip when the ball is in *this viewer's* court (design: NEEDS YOU). */
const needsMe = computed(() => {
  const action = props.ticket.next_action
  if (!action || action.key === 'none' || action.disabled) return false
  return action.actor === auth.activeRole
})
const strip = computed(() => {
  const t = props.ticket
  if (isCompleted.value) return 'bg-ink'
  if (needsMe.value) return 'bg-brand'
  if (['ready', 'dispatched', 'delivered'].includes(t.status)) return 'bg-success'
  if (['in_production', 'finishing', 'quality_check', 'paid'].includes(t.status)) return 'bg-brand-deep'
  if (t.status === 'awaiting_payment') return 'bg-warn'
  return 'bg-line-2'
})

const stageLabel = computed(() => {
  if (isCompleted.value) return 'All stages'
  const labels: Record<string, string> = {
    quote: 'Quote',
    payment: 'Payment',
    artwork: 'Artwork',
    production: 'Production',
    delivery: 'Delivery',
  }
  return labels[stage.value] ?? stage.value
})

/** Whose court the ball is in — from the ticket's own next_action. */
const ball = computed(() => {
  const action = props.ticket.next_action
  if (isCompleted.value) return 'Ticket complete'
  if (!action || action.key === 'none') return 'In motion'
  const actor =
    action.actor === auth.activeRole
      ? 'You'
      : action.actor === 'buyer'
        ? 'Buyer'
        : action.actor === 'manager'
          ? 'Manager'
          : action.actor === 'printer'
            ? 'Printer'
            : action.actor
  return `Ball: ${actor}`
})

const actionLabel = computed(() => {
  const action = props.ticket.next_action
  if (!action || action.key === 'none' || action.disabled) return ''
  return action.label
})

/** The design's money line: "KES 4,120 · M-Pesa pending". */
const moneyLine = computed(() => {
  const total = props.ticket.quote?.financials?.client_total ?? props.ticket.payment?.amount ?? null
  if (total == null || !total) return null
  const pay = props.ticket.payment
  if (pay && !['paid', 'confirmed', 'released'].includes(pay.status)) {
    const method = pay.method === 'mpesa' ? 'M-Pesa' : pay.method
    return `${formatKes(total)} · ${method} pending`
  }
  return formatKes(total)
})
</script>

<template>
  <component
    :is="href ? linkComponent : 'div'"
    :to="href || undefined"
    class="card-double neu-raised-sm block cursor-pointer overflow-hidden transition hover:shadow-raised"
  >
    <div class="flex items-stretch">
      <span class="w-[4px] flex-none" :class="strip" aria-hidden="true" />
      <div class="min-w-0 flex-1 p-4">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <p class="text-xs font-bold text-brand">{{ ticket.reference }}</p>
              <StatusBadge :status="ticket.status" />
            </div>
            <p class="mt-1 truncate text-sm font-bold text-ink">{{ ticket.title }}</p>
            <p class="mt-0.5 truncate text-xs text-muted">
              {{ ticket.buyer?.shop_name || [ticket.buyer?.first_name, ticket.buyer?.last_name].filter(Boolean).join(' ') || '—' }}
            </p>
            <p v-if="moneyLine" class="mt-0.5 truncate text-xs font-bold tabular-nums text-ink-2">
              {{ moneyLine }}
            </p>
          </div>
          <div class="flex shrink-0 flex-col items-end gap-1.5 text-right">
            <!-- The design's timestamp pair: absolute + relative essence. -->
            <p v-if="when.absolute" class="text-[11px] font-semibold tabular-nums text-ink-2">
              {{ when.absolute }}
            </p>
            <p v-if="when.relative" class="text-[10px] font-semibold text-muted">
              {{ when.relative }}
            </p>
            <p v-if="actionLabel" class="text-[11px] font-bold text-brand">{{ actionLabel }}</p>
            <div class="flex items-center gap-1.5">
              <BaseBadge v-if="ticket.payment" :tone="ticket.payment.status === 'paid' ? 'success' : 'warning'">
                {{ ticket.payment.status === 'paid' ? 'Paid' : 'Unpaid' }}
              </BaseBadge>
            </div>
          </div>
        </div>

        <div class="mt-3 flex items-center justify-between gap-3 border-t border-line pt-2.5 text-[11px] font-semibold">
          <span class="min-w-0 truncate text-muted">
            Stage: <span class="text-ink-2">{{ stageLabel }}</span>
            <span class="mx-1.5 text-line-2" aria-hidden="true">·</span>
            {{ ball }}
          </span>
          <span class="flex-none tabular-nums text-muted">{{ ticket.stage_percent }}%</span>
        </div>
      </div>
    </div>
  </component>
</template>
