<script setup lang="ts">
import { useToastStore } from '~/stores/toast'

const toasts = useToastStore()

const tones: Record<string, string> = {
  success: 'border-success text-success',
  error: 'border-danger text-danger',
  info: 'border-line-2 text-ink-2',
  warning: 'border-brand text-brand-3',
}
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6"
    aria-live="polite"
    aria-atomic="false"
  >
    <TransitionGroup name="toast">
      <div
        v-for="toast in toasts.items"
        :key="toast.id"
        class="neu-raised pointer-events-auto flex w-full max-w-sm items-start gap-3 border-l-4 p-4"
        :class="tones[toast.tone]"
        role="status"
      >
        <div class="flex-1">
          <p class="text-sm font-bold text-ink">{{ toast.title }}</p>
          <p v-if="toast.message" class="mt-1 text-xs text-ink-2">
            {{ toast.message }}
          </p>
        </div>
        <button
          type="button"
          class="text-muted hover:text-ink"
          aria-label="Dismiss notification"
          @click="toasts.dismiss(toast.id)"
        >
          ✕
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: opacity 160ms ease, transform 160ms ease;
}
.toast-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.toast-leave-to {
  opacity: 0;
  transform: translateY(4px);
}
</style>
