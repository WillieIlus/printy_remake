<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue?: boolean
    label?: string
    description?: string
    disabled?: boolean
  }>(),
  { modelValue: false, label: undefined, description: undefined, disabled: false },
)

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const track = computed(() => [
  'relative h-6 w-11 shrink-0 rounded-full border transition',
  props.modelValue ? 'border-brand bg-brand' : 'border-line-2 bg-surface-3',
  props.disabled ? 'opacity-50' : '',
])

const thumb = computed(() => [
  'absolute top-0.5 h-4.5 w-4.5 rounded-full bg-surface shadow transition-all',
  props.modelValue ? 'left-[22px]' : 'left-0.5',
])
</script>

<template>
  <label :class="['flex items-center gap-3', disabled ? 'cursor-not-allowed' : 'cursor-pointer']">
    <button
      type="button"
      role="switch"
      :aria-checked="modelValue"
      :disabled="disabled"
      :class="track"
      @click="emit('update:modelValue', !modelValue)"
    >
      <span :class="thumb" />
    </button>
    <span v-if="label || description">
      <span class="block text-sm font-semibold text-ink">{{ label }}</span>
      <span v-if="description" class="block text-xs text-muted">{{ description }}</span>
    </span>
  </label>
</template>
