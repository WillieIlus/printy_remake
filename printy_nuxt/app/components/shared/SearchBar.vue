<script setup lang="ts">
import BaseLoader from '~/components/ui/BaseLoader.vue'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    placeholder?: string
    loading?: boolean
  }>(),
  { modelValue: '', placeholder: 'Search…', loading: false },
)

const emit = defineEmits<{ 'update:modelValue': [value: string]; submit: [] }>()

let timer: ReturnType<typeof setTimeout> | undefined

function onInput(event: Event) {
  const value = (event.target as HTMLInputElement).value
  emit('update:modelValue', value)
  clearTimeout(timer)
  timer = setTimeout(() => emit('submit'), 250)
}
</script>

<template>
  <div class="relative w-full">
    <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted" aria-hidden="true">
      ⌕
    </span>
    <input
      :value="modelValue"
      type="search"
      :placeholder="placeholder"
      class="neu-inset h-11 w-full pl-9 pr-10 text-base text-ink placeholder:text-muted-2 focus:outline-none focus:ring-2 focus:ring-brand/40"
      @input="onInput"
      @keydown.enter="emit('submit')"
    />
    <span v-if="loading" class="absolute inset-y-0 right-3 flex items-center">
      <BaseLoader :size="16" label="Searching" />
    </span>
  </div>
</template>
