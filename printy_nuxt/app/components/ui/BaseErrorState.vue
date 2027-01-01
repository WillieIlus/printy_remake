<script setup lang="ts">
import BaseButton from './BaseButton.vue'
withDefaults(
  defineProps<{
    title?: string
    message?: string
    retryable?: boolean
    compact?: boolean
  }>(),
  {
    title: 'Something went wrong',
    message: undefined,
    retryable: true,
    compact: false,
  },
)

const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <div
    :class="[
      'flex flex-col items-center justify-center text-center',
      compact ? 'py-8' : 'py-14',
    ]"
    role="alert"
  >
    <span
      class="neu-inset-sm mb-4 flex h-12 w-12 items-center justify-center text-xl text-danger"
      aria-hidden="true"
    >
      !
    </span>
    <h3 class="text-base font-bold text-ink">{{ title }}</h3>
    <p v-if="message" class="mt-1.5 max-w-md text-sm text-muted">{{ message }}</p>
    <div v-if="retryable" class="mt-4">
      <BaseButton size="sm" @click="emit('retry')">Try again</BaseButton>
    </div>
    <div v-if="$slots.default" class="mt-3">
      <slot />
    </div>
  </div>
</template>
