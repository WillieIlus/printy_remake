<script setup lang="ts">
import { computed, useId } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null
    value: string | number
    name?: string
    label?: string
    description?: string
    disabled?: boolean
  }>(),
  { modelValue: null, name: undefined, label: undefined, description: undefined, disabled: false },
)

const emit = defineEmits<{ 'update:modelValue': [value: string | number] }>()
const id = useId()

const dot = computed(() => (props.modelValue === props.value ? 'bg-brand' : 'bg-transparent'))
</script>

<template>
  <label :class="['flex items-start gap-3', disabled ? 'cursor-not-allowed' : 'cursor-pointer']">
    <input
      :id="id"
      type="radio"
      class="sr-only"
      :name="name"
      :value="value"
      :checked="modelValue === value"
      :disabled="disabled"
      @change="emit('update:modelValue', value)"
    />
    <span
      class="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-line-2 bg-surface"
      aria-hidden="true"
    >
      <span class="h-2.5 w-2.5 rounded-full" :class="dot" />
    </span>
    <span class="flex-1">
      <span class="block text-sm font-semibold text-ink">{{ label }}</span>
      <span v-if="description" class="mt-0.5 block text-xs text-muted">{{ description }}</span>
    </span>
  </label>
</template>
