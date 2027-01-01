<script setup lang="ts">
import { computed } from 'vue'
import type { JobTicket } from '~/types'
import { useJobsStore } from '~/stores/jobs'
import { useAuthStore } from '~/stores/auth'
import { useToastStore } from '~/stores/toast'
import BaseButton from '~/components/ui/BaseButton.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseLoader from '~/components/ui/BaseLoader.vue'
import TicketStageRail from '~/components/job-ticket/TicketStageRail.vue'
import { timeAgo } from '~/utils/ago'

/**
 * The design's CURRENT ACTION panel (screens 10–14): red needs-you block with
 * the ticket's own next action + button, and the latest message row.
 * The button either performs the server-declared action (production jobs) or
 * routes to the right flow (quote-stage → pricing page). Never invents codes.
 */
const props = defineProps<{ compact?: boolean; ticket?: JobTicket | null }>()

const jobs = useJobsStore()
const auth = useAuthStore()
const toasts = useToastStore()

const ticket = computed(() => props.ticket ?? jobs.current)
const action = computed(() => ticket.value?.next_action ?? null)
const isMine = computed(
  () => Boolean(action.value && action.value.key !== 'none' && !action.value.disabled
    && action.value.actor === auth.activeRole),
)
const latestMessage = computed(() => {
  const rows = jobs.messages ?? []
  return rows.length ? rows[rows.length - 1] : null
})

const busy = computed(() => jobs.actionInProgress)

async function run() {
  const current = ticket.value
  if (!current) return
  // Quote stage has no production job: the action happens in the pricing flow.
  if (current.current_stage === 'quote' && current.quote_request_id) {
    await navigateTo(`/manager/pricing/${current.reference}`)
    return
  }
  if (!action.value?.key || action.value.key === 'none') return
  try {
    await jobs.performNextAction(action.value.key)
    toasts.success('Done', action.value.label)
    await jobs.refreshCurrent()
  } catch (err) {
    toasts.error('Could not complete', (err as { message?: string }).message ?? 'Try again.')
  }
}
</script>

<template>
  <div>
    <BaseLoader v-if="jobs.loadingCurrent && !ticket" label="Loading ticket…" />
    <template v-else-if="ticket">
      <TicketStageRail :ticket="ticket" />

      <div v-if="!compact" class="mt-4 flex items-center justify-between gap-3">
        <p class="text-sm font-bold text-ink">
          Stage {{ (ticket.stages.findIndex((s) => s.state === 'in_progress') + 1) || 1 }}
          — {{ ticket.stages.find((s) => s.state === 'in_progress')?.label ?? '—' }}
        </p>
        <span class="text-xs font-bold tabular-nums text-muted">{{ ticket.stage_percent }}% of this stage</span>
      </div>
      <div class="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
        <div class="h-full rounded-full bg-brand transition-all" :style="{ width: `${ticket.stage_percent}%` }" />
      </div>

      <!-- CURRENT ACTION (red needs-you block) -->
      <div
        v-if="isMine && action"
        class="mt-4 rounded-panel border border-brand/40 bg-brand-soft p-4"
      >
        <p class="label-caps mb-0 text-brand-2">Current action · Needs you</p>
        <div class="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-base font-bold text-ink">{{ action.label }}</p>
            <p v-if="latestMessage?.body" class="mt-1 text-xs leading-5 text-ink-2">
              {{ latestMessage.body }}
            </p>
          </div>
          <BaseButton variant="brand" :loading="busy" @click="run">
            {{ action.label }}
          </BaseButton>
        </div>
      </div>
      <InsetSurface v-else-if="action" class="mt-4 p-4">
        <p class="label-caps mb-0">Waiting on {{ action.actor === 'none' ? 'the other side' : action.actor }}</p>
        <p class="mt-1 text-sm text-ink-2">{{ action.label }}</p>
      </InsetSurface>

      <!-- Latest message on this ticket -->
      <div v-if="latestMessage && !compact" class="mt-4 rounded-panel border border-line bg-surface p-4">
        <p class="label-caps mb-0">Latest message on this ticket</p>
        <p class="mt-1.5 text-xs text-ink-2">
          {{ latestMessage.sender ? [latestMessage.sender.first_name, latestMessage.sender.last_name].filter(Boolean).join(' ') : 'Update' }}
          · {{ timeAgo(latestMessage.sent_at) }}
        </p>
        <p v-if="latestMessage.body" class="mt-1 truncate text-sm font-semibold text-ink">
          {{ latestMessage.body }}
        </p>
      </div>
    </template>
  </div>
</template>
