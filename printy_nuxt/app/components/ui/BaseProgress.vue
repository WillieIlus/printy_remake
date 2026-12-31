<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    value: number
    tone?: 'brand' | 'success' | 'danger'
    height?: number
    showLabel?: boolean
  }>(),
  { tone: 'brand', height: 8, showLabel: false },
)

const clamped = computed(() => Math.max(0, Math.min(100, Math.round(props.value))))

const barColor = computed(
  () =>
    ({
      brand: 'bg-brand',
      success: 'bg-success',
      danger: 'bg-danger',
    })[props.tone],
)
</script>

<template>
  <div class="flex items-center gap-3">
    <div
      class="neu-track flex-1"
      :style="{ height: `${height}px` }"
      role="progressbar"
      :aria-valuenow="clamped"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div
        class="h-full rounded-full transition-[width] duration-500"
        :class="barColor"
        :style="{ width: `${clamped}%` }"
      />
    </div>
    <span v-if="showLabel" class="text-xs font-bold tabular-nums text-ink-2">
      {{ clamped }}%
    </span>
  </div>
</template>
