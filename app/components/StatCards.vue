<script setup lang="ts">
import { NuxtLink } from '#components'
defineProps<{ stats: { label: string; value: string | number | null | undefined; to?: string }[] }>()
</script>
<template>
  <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <li v-for="s in stats" :key="s.label">
      <component :is="s.to ? NuxtLink : 'div'" :to="s.to" class="app-surface block h-full p-4"><p class="mini-label">{{ s.label }}</p><p class="mt-2 text-2xl font-bold tabular-nums text-ink">{{ s.value ?? '—' }}</p></component>
    </li>
  </ul>
</template>
