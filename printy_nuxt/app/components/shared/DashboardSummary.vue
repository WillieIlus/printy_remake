<script setup lang="ts">
import { resolveComponent } from 'vue'

defineProps<{
  items: Array<{
    label: string
    value: string | number
    hint?: string
    tone?: 'brand' | 'success' | 'warning' | 'neutral'
    /** Where the card opens — every stat card leads to its filtered list. */
    to?: string
  }>
}>()

const tones: Record<string, string> = {
  brand: 'text-brand',
  success: 'text-success',
  warning: 'text-brand-2',
  neutral: 'text-ink',
}

const linkComponent = resolveComponent('NuxtLink')
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <component
      :is="item.to ? linkComponent : 'div'"
      v-for="item in items"
      :key="item.label"
      :to="item.to"
      :aria-label="item.to ? `Open ${item.label}` : undefined"
      class="neu-raised-sm block p-4"
      :class="item.to ? 'transition hover:-translate-y-0.5 hover:shadow-md' : ''"
    >
      <p class="label-caps">{{ item.label }}</p>
      <p class="mt-2 text-2xl font-bold" :class="tones[item.tone ?? 'neutral']">
        {{ item.value }}
      </p>
      <p v-if="item.hint" class="mt-1 text-[11px] font-semibold text-muted">{{ item.hint }}</p>
      <p v-if="item.to" class="mt-1 text-[11px] font-bold text-brand" aria-hidden="true">View →</p>
    </component>
  </div>
</template>
