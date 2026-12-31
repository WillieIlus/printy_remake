<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    tone?: 'neutral' | 'brand' | 'success' | 'danger' | 'warning' | 'ink'
    size?: 'sm' | 'md'
    dot?: boolean
  }>(),
  { tone: 'neutral', size: 'sm', dot: false },
)

const tones = {
  neutral: 'bg-surface-3 text-ink-2 border-line',
  brand: 'bg-brand-soft text-brand-3 border-brand-soft',
  success: 'bg-success-soft text-success border-success-soft',
  danger: 'bg-danger-soft text-danger border-danger-soft',
  warning: 'bg-warn-soft text-brand-3 border-warn-soft',
  ink: 'bg-ink text-surface border-ink',
}

const classes = computed(() => [
  'inline-flex items-center gap-1.5 rounded-chip border font-semibold',
  props.size === 'sm' ? 'px-2 py-0.5 text-2xs' : 'px-2.5 py-1 text-xs',
  tones[props.tone],
])

const dotColor = computed(
  () =>
    ({
      neutral: 'bg-muted',
      brand: 'bg-brand',
      success: 'bg-success',
      danger: 'bg-danger',
      warning: 'bg-brand-2',
      ink: 'bg-surface',
    })[props.tone],
)
</script>

<template>
  <span :class="classes">
    <span v-if="dot" class="h-1.5 w-1.5 rounded-full" :class="dotColor" />
    <slot />
  </span>
</template>
