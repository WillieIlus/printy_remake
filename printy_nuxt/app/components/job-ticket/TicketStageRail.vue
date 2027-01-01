<script setup lang="ts">
import { computed } from 'vue'
import { Plus, Minus } from 'lucide-vue-next'
import type { JobTicket, StageProgress } from '~/types'

/**
 * The design's horizontal stage chip rail (screens 10–14): numbered chips,
 * done ✓+, active ●− (solid brand), upcoming ○+, overlays inside stages.
 */
const props = defineProps<{ ticket: JobTicket }>()

const stages = computed<StageProgress[]>(() => props.ticket?.stages ?? [])

function marker(state: string): 'done' | 'active' | 'pending' {
  if (state === 'complete') return 'done'
  if (state === 'in_progress' || state === 'blocked') return 'active'
  return 'pending'
}
</script>

<template>
  <ol class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
    <li
      v-for="(stage, index) in stages"
      :key="stage.key"
      :class="[
        'flex items-center gap-2 rounded-card border p-2.5',
        marker(stage.state) === 'active'
          ? 'border-brand bg-brand text-white'
          : 'border-line bg-surface',
      ]"
    >
      <span
        :class="[
          'flex h-6 w-6 flex-none items-center justify-center rounded-full text-[11px] font-bold',
          marker(stage.state) === 'done'
            ? 'bg-success text-white'
            : marker(stage.state) === 'active'
              ? 'bg-white/25 text-white'
              : 'bg-surface-3 text-muted',
        ]"
      >{{ index + 1 }}</span>
      <span class="min-w-0 flex-1">
        <span
          class="block truncate text-xs font-bold"
          :class="marker(stage.state) === 'active' ? 'text-white' : 'text-ink'"
        >{{ stage.label }}</span>
        <span
          class="block truncate text-[10px]"
          :class="marker(stage.state) === 'active' ? 'text-white/85' : 'text-muted'"
        >{{ stage.state === 'complete' ? 'Done' : stage.state === 'in_progress' ? 'In progress' : stage.state === 'blocked' ? 'Blocked' : 'Not started' }}</span>
      </span>
      <span class="flex flex-none items-center gap-0.5" :class="marker(stage.state) === 'active' ? 'text-white' : 'text-muted'">
        <Plus v-if="marker(stage.state) !== 'active'" :size="12" />
        <Minus v-else :size="12" />
      </span>
    </li>
  </ol>
</template>
