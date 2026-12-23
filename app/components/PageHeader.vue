<script setup lang="ts">
defineProps<{ kicker?: string; title: string; subtitle?: string; back?: string }>()
</script>
<template>
  <div class="mb-6">
    <NuxtLink v-if="back" :to="back" class="mb-3 inline-block text-xs font-semibold text-muted">← Back</NuxtLink>
    <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p v-if="kicker" class="kicker">{{ kicker }}</p>
        <h1 class="page-title mt-1">{{ title }}</h1>
        <p v-if="subtitle" class="page-subtitle max-w-[680px]">{{ subtitle }}</p>
      </div>
      <div class="flex flex-wrap gap-2"><slot /></div>
    </div>
  </div>
</template>
