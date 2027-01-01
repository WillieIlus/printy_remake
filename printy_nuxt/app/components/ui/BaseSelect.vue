<script setup lang="ts">
import { computed, useId } from 'vue'

export interface SelectOption {
  value: string | number
  label: string
  description?: string
  disabled?: boolean
}

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null
    label?: string
    options: SelectOption[]
    placeholder?: string
    error?: string | null
    hint?: string | null
    required?: boolean
    disabled?: boolean
    size?: 'md' | 'sm'
  }>(),
  {
    modelValue: null,
    label: undefined,
    placeholder: 'Select…',
    error: null,
    hint: null,
    required: false,
    disabled: false,
    size: 'md',
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: string | number] }>()

const id = props.label ? useId() : undefined

const controlClass = computed(() => [
  'neu-inset w-full appearance-none pr-9 font-medium text-ink',
  'focus:outline-none focus:ring-2 focus:ring-brand/40',
  'disabled:cursor-not-allowed disabled:opacity-60',
  props.size === 'sm' ? 'h-9 px-3 text-sm' : 'h-11 px-3.5 text-base',
  props.error ? 'border-danger' : '',
])
</script>

<template>
  <div class="w-full">
    <label v-if="label" :for="id" class="label-caps mb-1.5 block">
      {{ label }}
    </label>
    <div class="relative">
      <select
        :id="id"
        :value="modelValue ?? ''"
        :required="required"
        :disabled="disabled"
        :class="controlClass"
        @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
      >
        <option value="" disabled>{{ placeholder }}</option>
        <option
          v-for="option in options"
          :key="option.value"
          :value="option.value"
          :disabled="option.disabled"
        >
          {{ option.label }}
        </option>
      </select>
      <span
        class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted"
        aria-hidden="true"
      >
        <svg width="12" height="8" viewBox="0 0 12 8" fill="none">
          <path d="M1 1.5L6 6.5L11 1.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        </svg>
      </span>
    </div>
    <p v-if="error" class="mt-1.5 text-xs font-semibold text-danger">{{ error }}</p>
    <p v-else-if="hint" class="mt-1.5 text-xs text-muted">{{ hint }}</p>
  </div>
</template>
