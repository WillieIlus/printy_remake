<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CanonicalStage, JobTicket, StageProgress } from '~/types'
import { STAGE_INDEX, STAGE_LABELS } from '~/utils/stages'
import StageActivityList from './StageActivityList.vue'
import BaseProgress from '~/components/ui/BaseProgress.vue'
import StatusBadge from '~/components/shared/StatusBadge.vue'

const props = defineProps<{ ticket: JobTicket }>()

const expanded = ref<CanonicalStage | null>(props.ticket.current_stage)

function toggle(stage: CanonicalStage) {
  expanded.value = expanded.value === stage ? null : stage
}

const stages = computed<StageProgress[]>(() =>
  props.ticket.stages?.length
    ? props.ticket.stages
    : ([
        { key: 'quote', label: 'Quote' },
        { key: 'payment', label: 'Payment' },
        { key: 'artwork', label: 'Artwork' },
        { key: 'production', label: 'Production' },
        { key: 'delivery', label: 'Delivery' },
      ] as StageProgress[]),
)

const activeStage = computed<StageProgress | undefined>(() =>
  stages.value.find((s) => s.key === expanded.value) ?? stages.value[0],
)

function icon(state: StageProgress['state']): string {
  if (state === 'complete') return '✓'
  if (state === 'in_progress') return '●'
  if (state === 'blocked') return '!'
  return '○'
}

function iconTone(state: StageProgress['state']): string {
  if (state === 'complete') return 'text-success'
  if (state === 'in_progress') return 'text-brand'
  if (state === 'blocked') return 'text-danger'
  return 'text-muted-2'
}
</script>

<template>
  <div class="grid gap-4 lg:grid-cols-[280px_1fr]">
    <!-- Stage rail -->
    <ol class="neu-raised-sm flex gap-2 overflow-x-auto p-2 lg:flex-col lg:overflow-visible">
      <li v-for="stage in stages" :key="stage.key" class="min-w-[150px] flex-1 lg:min-w-0">
        <button
          type="button"
          :class="[
            'flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left transition',
            expanded === stage.key ? 'neu-inset-sm' : 'hover:bg-surface-2',
          ]"
          :aria-expanded="expanded === stage.key"
          @click="toggle(stage.key)"
        >
          <span
            :class="[
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold',
              stage.state === 'complete'
                ? 'border-success bg-success text-white'
                : stage.state === 'in_progress'
                  ? 'border-brand bg-brand text-white'
                  : 'border-line-2 bg-surface text-muted',
            ]"
          >
            {{ STAGE_INDEX[stage.key] }}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-bold text-ink">
              {{ STAGE_LABELS[stage.key] }}
            </span>
            <span class="block truncate text-[11px] font-semibold text-muted">
              {{ stage.summary ?? '—' }}
            </span>
          </span>
          <span :class="['text-sm font-bold', iconTone(stage.state)]" aria-hidden="true">
            {{ icon(stage.state) }}
          </span>
          <span class="text-xs font-bold text-muted" aria-hidden="true">
            {{ expanded === stage.key ? '−' : '+' }}
          </span>
        </button>
      </li>
    </ol>

    <!-- Expanded stage panel -->
    <section v-if="activeStage" class="neu-raised p-4 sm:p-5" aria-live="polite">
      <header class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="eyebrow">Stage {{ STAGE_INDEX[activeStage.key] }} of 5</p>
          <h3 class="mt-1 text-lg font-bold text-ink">{{ activeStage.label }}</h3>
        </div>
        <div class="text-right">
          <StatusBadge :status="activeStage.state" />
          <p class="mt-1 text-xs font-semibold text-muted">
            {{ activeStage.percent }}% complete <span class="font-normal">of this stage only</span>
          </p>
        </div>
      </header>

      <div class="mt-4">
        <BaseProgress :value="activeStage.percent" :tone="activeStage.state === 'complete' ? 'success' : 'brand'" show-label />
      </div>

      <dl class="mt-5 grid gap-3 sm:grid-cols-2">
        <div class="neu-inset-sm p-3">
          <dt class="label-caps">Time taken</dt>
          <dd class="mt-1 text-sm font-bold text-ink">{{ activeStage.time_taken ?? '—' }}</dd>
        </div>
        <div class="neu-inset-sm p-3">
          <dt class="label-caps">Estimated time remaining</dt>
          <dd class="mt-1 text-sm font-bold text-ink">{{ activeStage.estimated_remaining ?? '—' }}</dd>
        </div>
        <div class="neu-inset-sm p-3">
          <dt class="label-caps">Started</dt>
          <dd class="mt-1 text-sm font-bold text-ink">{{ activeStage.started_at ?? 'Awaiting start' }}</dd>
        </div>
        <div class="neu-inset-sm p-3">
          <dt class="label-caps">Expected completion</dt>
          <dd class="mt-1 text-sm font-bold text-ink">{{ activeStage.expected_completion ?? 'Not available' }}</dd>
        </div>
        <div class="neu-inset-sm p-3">
          <dt class="label-caps">Current activity</dt>
          <dd class="mt-1 text-sm font-bold text-ink">{{ activeStage.current_activity ?? '—' }}</dd>
        </div>
        <div class="neu-inset-sm p-3">
          <dt class="label-caps">Next activity</dt>
          <dd class="mt-1 text-sm font-bold text-ink">{{ activeStage.next_activity ?? '—' }}</dd>
        </div>
        <div class="neu-inset-sm p-3 sm:col-span-2">
          <dt class="label-caps">Responsible party</dt>
          <dd class="mt-1 text-sm font-bold text-ink">{{ ticket.responsible_party ?? '—' }}</dd>
        </div>
      </dl>

      <div v-if="activeStage.activities?.length" class="mt-5">
        <p class="label-caps mb-2">Stage activities</p>
        <StageActivityList :activities="activeStage.activities" />
      </div>
    </section>
  </div>
</template>
