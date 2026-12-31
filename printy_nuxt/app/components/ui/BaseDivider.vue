<script setup lang="ts">
withDefaults(
  defineProps<{ label?: string; spaced?: boolean }>(),
  { label: undefined, spaced: true },
)
</script>

<template>
  <div v-if="label" class="flex items-center gap-3" :class="spaced ? 'my-4' : ''">
    <span class="h-px flex-1 bg-line" />
    <span class="label-caps">{{ label }}</span>
    <span class="h-px flex-1 bg-line" />
  </div>
  <hr v-else class="border-0" :class="spaced ? 'my-4' : ''">
</template>
