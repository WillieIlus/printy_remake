<script setup lang="ts">
defineProps<{ stats: { label: string; value: string | number | null | undefined }[] }>()
</script>
<template>
  <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <div v-for="s in stats" :key="s.label" class="app-surface p-4"><dt class="mini-label">{{ s.label }}</dt><dd class="mt-2 text-2xl font-bold tabular-nums text-ink">{{ s.value ?? '—' }}</dd></div>
  </dl>
</template>
