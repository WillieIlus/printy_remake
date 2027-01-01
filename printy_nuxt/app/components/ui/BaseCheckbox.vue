<script setup lang="ts">
import { computed, useId } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue?: boolean
    label?: string
    description?: string
    error?: string | null
    disabled?: boolean
  }>(),
  { modelValue: false, label: undefined, description: undefined, error: null, disabled: false },
)

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const id = useId()

const boxClass = computed(() => [
  'flex h-5 w-5 items-center justify-center rounded-chip border transition',
  props.modelValue ? 'border-brand bg-brand text-white' : 'border-line-2 bg-surface',
  props.disabled ? 'opacity-50' : '',
])
</script>

<template>
  <label :class="['flex items-start gap-3', disabled ? 'cursor-not-allowed' : 'cursor-pointer']">
    <input
      :id="id"
      type="checkbox"
      class="sr-only"
      :checked="modelValue"
      :disabled="disabled"
      @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
    />
    <span :class="boxClass" aria-hidden="true">
      <svg v-if="modelValue" width="11" height="9" viewBox="0 0 11 9" fill="none">
        <path d="M1 4.5L4 7.5L10 1" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </svg>
    </span>
    <span v-if="label || description" class="flex-1">
      <span class="block text-sm font-semibold text-ink">{{ label }}</span>
      <span v-if="description" class="mt-0.5 block text-xs text-muted">{{ description }}</span>
      <span v-if="error" class="mt-1 block text-xs font-semibold text-danger">{{ error }}</span>
    </span>
  </label>
</template>
