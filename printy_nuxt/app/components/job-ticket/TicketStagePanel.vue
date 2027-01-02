<script setup lang="ts">
import { computed } from 'vue'
import { Check, Clock, Minus, Plus } from 'lucide-vue-next'
import type { JobTicket } from '~/types'
import { CANONICAL_STAGES } from '~/types'
import { formatDateTime } from '~/utils/format'
import { timeAgo } from '~/utils/ago'
import { useAuthStore } from '~/stores/auth'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'

/**
 * The design's deep "Stage N — X" panel (screens 11–14, 25–33): state chip,
 * per-stage progress bar, timing grid, current/next activity and the
 * responsible party — the stage body that sits under the stage rail.
 */
const props = defineProps<{ ticket: JobTicket; stageKey?: string | null }>()

const auth = useAuthStore()

const ROLE_TITLES: Record<string, string> = {
  buyer: 'Buyer',
  manager: 'Print manager',
  printer: 'Print partner',
  admin: 'Printy admin',
}

const stage = computed(() => {
  const key = props.stageKey ?? props.ticket.current_stage
  return props.ticket.stages.find((s) => s.key === key) ?? props.ticket.stages[0] ?? null
})

const stageNumber = computed(() => {
  if (!stage.value) return 1
  const idx = CANONICAL_STAGES.indexOf(stage.value.key)
  return idx >= 0 ? idx + 1 : 1
})

const needsMe = computed(() => {
  const action = props.ticket.next_action
  return Boolean(
    action && !action.disabled && action.key !== 'none' && action.actor === auth.activeRole,
  )
})

const stateChip = computed<{ text: string; tone: 'brand' | 'success' | 'warning' | 'ink' } | null>(() => {
  const s = stage.value
  if (!s) return null
  if (s.state === 'complete') return { text: 'COMPLETE', tone: 'success' }
  if (s.state === 'blocked') return { text: 'BLOCKED', tone: 'warning' }
  if (s.state === 'not_started') return { text: 'NOT STARTED', tone: 'ink' }
  return needsMe.value ? { text: 'AWAITING ACTION', tone: 'brand' } : { text: 'IN PROGRESS', tone: 'brand' }
})

const responsible = computed(() => {
  const action = props.ticket.next_action
  if (!action || action.actor === 'none') return 'Printy ops'
  if (action.actor === auth.activeRole) {
    const name = auth.fullName || 'You'
    return `You — ${name}, ${ROLE_TITLES[auth.activeRole ?? 'buyer'] ?? 'Member'}`
  }
  if (action.actor === 'buyer') {
    const b = props.ticket.buyer
    const buyerName = b?.shop_name || [b?.first_name, b?.last_name].filter(Boolean).join(' ') || 'the buyer'
    return `Buyer — ${buyerName}`
  }
  return ROLE_TITLES[action.actor] ?? 'Printy ops'
})

const isDone = computed(() => stage.value?.state === 'complete')

const startedLine = computed(() => {
  const iso = stage.value?.started_at
  if (!iso) return 'Not available'
  return `${formatDateTime(iso)} · ${timeAgo(iso)}`
})

const completionLine = computed(() => {
  const iso = stage.value?.expected_completion
  if (!iso) return isDone.value ? formatDateTime(stage.value?.started_at ?? null) : 'Not available'
  return `${formatDateTime(iso)} (est.)`
})

const activityRows = computed(() => {
  const s = stage.value
  const rows: Array<{ label: string; value: string }> = []
  if (s?.current_activity) rows.push({ label: 'CURRENT ACTIVITY', value: s.current_activity })
  if (s?.next_activity) rows.push({ label: 'NEXT ACTIVITY', value: s.next_activity })
  if (rows.length) return rows
  // Fallbacks from what the ticket does carry.
  if (needsMe.value && props.ticket.next_action) {
    rows.push({ label: 'CURRENT ACTIVITY', value: props.ticket.next_action.label })
  }
  return rows
})

const activities = computed(() => stage.value?.activities ?? [])

/**
 * The design's per-stage, per-role guidance notes (screens 22–33) — the
 * small print that teaches who may do what on this stage.
 */
const stageNote = computed<string | null>(() => {
  const key = stage.value?.key
  const role = auth.activeRole
  if (key === 'payment') {
    if (role === 'buyer')
      return 'Payment is complete only after verified M-Pesa confirmation — a pending prompt is not a paid order. Printy holds the funds in custody until delivery is confirmed.'
    if (role === 'manager')
      return 'You cannot mark this payment paid. Confirmation comes only from verified M-Pesa / Printy payment records.'
    if (role === 'printer')
      return 'You only see the production release status here. Buyer payment details are never shown to you.'
  }
  if (key === 'artwork') {
    if (role === 'buyer')
      return 'Uploading a file does not approve it. Your manager reviews each version and approves the one used for production.'
    if (role === 'manager')
      return 'File received, under review, changes requested and approved are four distinct states on this ticket.'
    if (role === 'printer')
      return 'Approved artwork appears here once your manager releases it for production.'
  }
  if (key === 'production') {
    if (role === 'manager')
      return 'You coordinate production and chase updates here. You do not print, and you cannot mark the printer\u2019s work complete yourself.'
    if (role === 'printer')
      return 'Update each activity on this ticket. Quality check is recorded by the manager — you cannot approve your own QC.'
    if (role === 'buyer')
      return 'You see the simplified progress; your manager coordinates all production detail. Estimated completion is based on the printer\u2019s current queue, not a guaranteed deadline.'
  }
  if (key === 'delivery') {
    if (role === 'manager')
      return 'Authorising dispatch is separate from the printer physically dispatching and from the buyer confirming receipt. Each is recorded on this ticket.'
    if (role === 'printer')
      return 'Dispatch authorisation (manager), physical dispatch (you) and the buyer\u2019s receipt confirmation are three separate recorded events.'
    if (role === 'buyer')
      return 'Your delivery PIN is shown only at handover and never printed on the label.'
  }
  return null
})
</script>

<template>
  <RaisedSurface v-if="stage" class="p-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p class="text-base font-bold tracking-tight">
          Stage {{ stageNumber }} — {{ stage.label }}
        </p>
        <p class="mt-0.5 text-xs text-muted">
          {{ stage.percent }}% complete <span class="text-label">of this stage only</span>
        </p>
      </div>
      <BaseBadge v-if="stateChip" :tone="stateChip.tone">{{ stateChip.text }}</BaseBadge>
    </div>

    <!-- Stage progress bar: 0% → 100% of this stage only -->
    <div class="mt-4">
      <div class="neu-inset-sm h-2.5 overflow-hidden rounded-full">
        <div
          class="h-full rounded-full transition-all"
          :class="isDone ? 'bg-success' : 'bg-brand'"
          :style="{ width: `${Math.min(100, Math.max(0, stage.percent))}%` }"
        />
      </div>
      <div class="mt-1 flex justify-between text-[10px] font-semibold text-label">
        <span>0%</span><span>100%</span>
      </div>
    </div>

    <!-- Timing grid -->
    <div class="mt-4 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
      <div class="flex items-baseline justify-between gap-3 border-b border-line pb-1.5">
        <span class="label-caps text-[10px]">Time taken</span>
        <span class="font-bold">{{ stage.time_taken ?? '—' }}</span>
      </div>
      <div class="flex items-baseline justify-between gap-3 border-b border-line pb-1.5">
        <span class="label-caps text-[10px]">Est. time remaining</span>
        <span class="font-bold">{{ stage.estimated_remaining ?? '—' }}</span>
      </div>
      <div class="flex items-baseline justify-between gap-3 border-b border-line pb-1.5">
        <span class="label-caps text-[10px]">Started</span>
        <span class="font-bold">{{ startedLine }}</span>
      </div>
      <div class="flex items-baseline justify-between gap-3 border-b border-line pb-1.5">
        <span class="label-caps text-[10px]">{{ isDone ? 'Completed' : 'Expected completion' }}</span>
        <span class="font-bold">{{ completionLine }}</span>
      </div>
    </div>

    <!-- Current / next activity -->
    <dl v-if="activityRows.length" class="mt-4 space-y-2 text-xs">
      <div v-for="row in activityRows" :key="row.label" class="flex items-baseline gap-2">
        <dt class="label-caps w-36 shrink-0 text-[10px]">{{ row.label }}</dt>
        <dd class="font-semibold text-ink-2">{{ row.value }}</dd>
      </div>
      <div class="flex items-baseline gap-2">
        <dt class="label-caps w-36 shrink-0 text-[10px]">Responsible party</dt>
        <dd class="font-semibold text-ink-2">{{ responsible }}</dd>
      </div>
    </dl>

    <!-- Stage activity checklist (production workflow, screen 30) -->
    <p v-if="activities.length" class="label-caps mt-4 mb-2 text-[10px]">Stage activities</p>
    <ul v-if="activities.length" class="space-y-1.5">
      <li
        v-for="(act, i) in activities"
        :key="act.key + String(i)"
        class="flex items-center gap-2 text-xs"
      >
        <span
          :class="[
            'flex h-4 w-4 items-center justify-center rounded-full',
            act.state === 'done'
              ? 'bg-success text-white'
              : act.state === 'in_progress'
                ? 'bg-brand text-white'
                : 'border border-line text-label',
          ]"
        >
          <Check v-if="act.state === 'done'" :size="10" />
          <Minus v-else-if="act.state === 'in_progress'" :size="10" />
          <Plus v-else :size="10" />
        </span>
        <span :class="act.state === 'done' ? 'font-semibold text-ink-2' : act.state === 'in_progress' ? 'font-semibold text-brand' : 'text-muted'">
          {{ act.label }}
        </span>
        <span v-if="act.completed_at" class="ml-auto inline-flex items-center gap-1 text-[10px] text-label">
          <Clock :size="10" /> {{ timeAgo(act.completed_at) }}
        </span>
      </li>
    </ul>

    <!-- The design's per-stage guidance small print -->
    <InsetSurface v-if="stageNote" class="mt-4 p-3 text-[11px] text-ink-2">
      {{ stageNote }}
    </InsetSurface>
  </RaisedSurface>
</template>
