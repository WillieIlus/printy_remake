<script setup lang="ts">
import { computed, useId } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null
    label?: string
    type?: string
    placeholder?: string
    error?: string | null
    hint?: string | null
    required?: boolean
    disabled?: boolean
    autocomplete?: string
    inputmode?: 'text' | 'numeric' | 'email' | 'tel'
    maxlength?: number
  }>(),
  {
    modelValue: '',
    label: undefined,
    type: 'text',
    placeholder: '',
    error: null,
    hint: null,
    required: false,
    disabled: false,
    autocomplete: 'off',
    inputmode: 'text',
    maxlength: undefined,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: [event: FocusEvent]
  enter: [event: KeyboardEvent]
}>()

const id = props.label ? useId() : undefined

const controlClass = computed(() => [
  'neu-inset w-full rounded-control px-3.5 text-base text-ink placeholder:text-muted-2',
  'focus:outline-none focus:ring-2 focus:ring-brand/40',
  'disabled:cursor-not-allowed disabled:opacity-60',
  props.error ? 'border-danger' : '',
  props.type === 'textarea' ? 'min-h-[96px] py-2.5' : 'h-11',
])
</script>

<template>
  <div class="w-full">
    <label
      v-if="label"
      :for="id"
      class="label-caps mb-1.5 flex items-center justify-between"
    >
      <span>{{ label }}</span>
      <span v-if="hint" class="text-[10px] font-medium normal-case tracking-normal text-muted">
        {{ hint }}
      </span>
    </label>

    <div class="relative">
      <span
        v-if="$slots.leading"
        class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted"
      >
        <slot name="leading" />
      </span>

      <input
        :id="id"
        :type="type"
        :value="modelValue"
        :placeholder="placeholder"
        :required="required"
        :disabled="disabled"
        :autocomplete="autocomplete"
        :inputmode="inputmode"
        :maxlength="maxlength"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? `${id}-error` : undefined"
        :class="[controlClass, $slots.leading ? 'pl-9' : '', $slots.trailing ? 'pr-10' : '']"
        @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        @blur="emit('blur', $event)"
        @keydown.enter="emit('enter', $event)"
      />

      <span
        v-if="$slots.trailing"
        class="absolute inset-y-0 right-2 flex items-center"
      >
        <slot name="trailing" />
      </span>
    </div>

    <p v-if="error" :id="`${id}-error`" class="mt-1.5 text-xs font-semibold text-danger">
      {{ error }}
    </p>
  </div>
</template>
