<script setup lang="ts">
import { computed, useId } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    label?: string
    placeholder?: string
    error?: string | null
    hint?: string | null
    required?: boolean
    disabled?: boolean
    rows?: number
    maxlength?: number
  }>(),
  {
    modelValue: '',
    label: undefined,
    placeholder: '',
    error: null,
    hint: null,
    required: false,
    disabled: false,
    rows: 4,
    maxlength: undefined,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const id = props.label ? useId() : undefined

const controlClass = computed(() => [
  'neu-inset w-full rounded-control px-3.5 py-2.5 text-base text-ink placeholder:text-muted-2',
  'focus:outline-none focus:ring-2 focus:ring-brand/40',
  'disabled:cursor-not-allowed disabled:opacity-60',
  props.error ? 'border-danger' : '',
])
</script>

<template>
  <div class="w-full">
    <label v-if="label" :for="id" class="label-caps mb-1.5 block">
      {{ label }}
    </label>
    <textarea
      :id="id"
      :value="modelValue"
      :placeholder="placeholder"
      :required="required"
      :disabled="disabled"
      :rows="rows"
      :maxlength="maxlength"
      :aria-invalid="error ? 'true' : undefined"
      :class="controlClass"
      @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
    />
    <p v-if="error" class="mt-1.5 text-xs font-semibold text-danger">{{ error }}</p>
    <p v-else-if="hint" class="mt-1.5 text-xs text-muted">{{ hint }}</p>
  </div>
</template>
