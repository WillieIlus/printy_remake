<script setup lang="ts">
// Renders the stage timeline exactly as the server projects it. The client never derives a stage.
defineProps<{ stages: { key: string; label: string; state?: string; status?: string }[] }>()
const stateOf = (s: { state?: string; status?: string }) => s.state || s.status || 'upcoming'
</script>
<template>
  <ol class="grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(110px,1fr))]">
    <li v-for="stage in stages" :key="stage.key" class="flex items-center gap-2 sm:block">
      <span :class="['block h-2 w-2 shrink-0 rounded-full sm:h-1.5 sm:w-full', stateOf(stage) === 'done' ? 'bg-success' : stateOf(stage) === 'current' ? 'bg-action' : 'bg-[#e4ded5]']" />
      <span :class="['text-xs sm:mt-1.5 sm:block', stateOf(stage) === 'current' ? 'font-bold text-ink' : 'text-muted']">{{ stage.label }}<span v-if="stateOf(stage) === 'current'" class="sr-only"> (current)</span></span>
    </li>
  </ol>
</template>
