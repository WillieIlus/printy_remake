<script setup lang="ts">
defineProps<{
  items: Array<{ label: string; value: string | number; hint?: string; tone?: 'brand' | 'success' | 'warning' | 'neutral' }>
}>()

const tones: Record<string, string> = {
  brand: 'text-brand',
  success: 'text-success',
  warning: 'text-brand-2',
  neutral: 'text-ink',
}
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <div v-for="item in items" :key="item.label" class="neu-raised-sm p-4">
      <p class="label-caps">{{ item.label }}</p>
      <p class="mt-2 text-2xl font-bold" :class="tones[item.tone ?? 'neutral']">
        {{ item.value }}
      </p>
      <p v-if="item.hint" class="mt-1 text-[11px] font-semibold text-muted">{{ item.hint }}</p>
    </div>
  </div>
</template>
