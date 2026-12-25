<script setup lang="ts">
// Imported by name: resolveComponent() inside a template expression returns plain text here,
// and the browser gets a <nuxtlink> tag that does nothing when clicked.
import { NuxtLink } from '#components'
export type Row = { id: string | number; to?: string; title: string; meta?: string; status?: string; label?: string; amount?: string; flag?: boolean }
defineProps<{ rows: Row[] }>()
</script>
<template>
  <ul class="divide-y divide-[#eee9e2]">
    <li v-for="row in rows" :key="row.id">
      <component :is="row.to ? NuxtLink : 'div'" :to="row.to" class="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4" :class="row.to ? 'hover:bg-[#faf8f3]' : ''">
        <div class="min-w-[180px] flex-1">
          <p class="flex items-center gap-2 text-sm font-semibold text-ink"><span v-if="row.flag" class="h-2 w-2 shrink-0 rounded-full bg-action" title="Needs your attention" />{{ row.title }}</p>
          <p v-if="row.meta" class="mt-1 text-xs text-muted">{{ row.meta }}</p>
        </div>
        <span v-if="row.amount" class="text-sm font-semibold tabular-nums text-ink">{{ row.amount }}</span>
        <StatusBadge :status="row.status" :label="row.label" />
        <slot name="actions" :row="row" />
      </component>
    </li>
  </ul>
</template>
