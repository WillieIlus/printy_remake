<script setup lang="ts">
import { resolveComponent } from 'vue'

defineProps<{
  items: Array<{
    label: string
    value: string | number
    hint?: string
    tone?: 'brand' | 'success' | 'warning' | 'neutral'
    /** Top strip colour, as in the design's stat cards. */
    strip?: 'brand' | 'success' | 'ink' | 'muted'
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

const strips: Record<string, string> = {
  brand: 'bg-brand',
  success: 'bg-success',
  ink: 'bg-ink',
  muted: 'bg-line-2',
}

const linkComponent = resolveComponent('NuxtLink')
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2" :class="items.length >= 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'">
    <component
      :is="item.to ? linkComponent : 'div'"
      v-for="item in items"
      :key="item.label"
      :to="item.to"
      :aria-label="item.to ? `Open ${item.label}` : undefined"
      class="card-double neu-raised-sm block overflow-hidden p-0"
      :class="item.to ? 'cursor-pointer transition hover:-translate-y-0.5 hover:shadow-md' : ''"
    >
      <span
        class="block h-[5px] w-full"
        :class="strips[item.strip ?? (item.tone === 'success' ? 'success' : item.tone === 'warning' ? 'brand' : 'muted')]"
        aria-hidden="true"
      />
      <span class="block p-4 pt-3">
        <p class="label-caps">{{ item.label }}</p>
        <p class="mt-2 text-2xl font-bold" :class="tones[item.tone ?? 'neutral']">
          {{ item.value }}
        </p>
        <p v-if="item.hint" class="mt-1 text-[11px] font-semibold text-muted">{{ item.hint }}</p>
        <p v-if="item.to" class="mt-1 text-[11px] font-bold text-brand" aria-hidden="true">View →</p>
      </span>
    </component>
  </div>
</template>
