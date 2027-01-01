<script setup lang="ts">
import type { ActivityState, ProductionActivityState } from '~/types'
import { computed } from 'vue'

const props = defineProps<{ activities: ProductionActivityState[] }>()

const stateIcon: Record<ActivityState, string> = {
  done: '✓',
  in_progress: '●',
  queued: '○',
  pending: '○',
}

const stateTone: Record<ActivityState, string> = {
  done: 'text-success',
  in_progress: 'text-brand',
  queued: 'text-muted-2',
  pending: 'text-muted-2',
}

const rows = computed(() =>
  props.activities.map((a) => ({
    ...a,
    stateLabel:
      a.state === 'done'
        ? a.completed_at
          ? `Done · ${a.completed_at}`
          : 'Done'
        : a.state === 'in_progress'
          ? `In progress${a.started_at ? ` · started ${a.started_at}` : ''}`
          : a.state === 'queued'
            ? 'Queued'
            : 'Pending',
  })),
)
</script>

<template>
  <ol class="space-y-3">
    <li v-for="row in rows" :key="row.key" class="flex items-start gap-3">
      <span :class="['mt-0.5 text-sm font-bold', stateTone[row.state]]" aria-hidden="true">
        {{ stateIcon[row.state] }}
      </span>
      <div class="min-w-0 flex-1">
        <p class="text-sm font-semibold text-ink">{{ row.label }}</p>
        <p class="text-xs text-muted">{{ row.stateLabel }}</p>
        <p v-if="row.note" class="mt-1 text-xs text-ink-2">{{ row.note }}</p>
      </div>
    </li>
  </ol>
</template>
