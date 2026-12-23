<script setup lang="ts">
import { Check, CircleAlert, X } from 'lucide-vue-next'
const { toast, clear } = useToast()
let timer: ReturnType<typeof setTimeout>
watch(toast, (value) => {
  clearTimeout(timer)
  if (value?.kind === 'ok') timer = setTimeout(clear, 5000)
})
</script>
<template>
  <div v-if="toast" class="fixed inset-x-3 bottom-4 z-[80] mx-auto max-w-md" :role="toast.kind === 'error' ? 'alert' : 'status'">
    <div class="flex items-start gap-3 rounded-xl border border-line bg-surface p-4 shadow-[0_12px_42px_rgba(23,43,54,.18)]">
      <span :class="toast.kind === 'error' ? 'bg-[#f7e9e7] text-danger' : 'bg-[#e8f3eb] text-success'" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
        <CircleAlert v-if="toast.kind === 'error'" :size="17" /><Check v-else :size="17" />
      </span>
      <p class="flex-1 text-sm leading-5 text-ink">{{ toast.text }}</p>
      <button type="button" class="p-1 text-muted" aria-label="Dismiss message" @click="clear"><X :size="16" /></button>
    </div>
  </div>
</template>
