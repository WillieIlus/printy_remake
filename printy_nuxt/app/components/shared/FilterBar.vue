<script setup lang="ts">
defineProps<{ filters: Array<{ label: string; value: string }>; active?: string }>()
const emit = defineEmits<{ select: [value: string] }>()
</script>

<template>
  <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
    <button
      v-for="filter in filters"
      :key="filter.value"
      type="button"
      :class="[
        'rounded-chip px-3 py-1.5 text-xs font-bold transition',
        active === filter.value ? 'neu-inset-sm text-ink' : 'text-muted hover:text-ink',
      ]"
      :aria-pressed="active === filter.value"
      @click="emit('select', filter.value)"
    >
      {{ filter.label }}
    </button>
  </div>
</template>
