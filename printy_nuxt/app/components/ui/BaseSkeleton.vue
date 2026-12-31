<script setup lang="ts">
withDefaults(
  defineProps<{
    height?: string
    width?: string
    radius?: string
    lines?: number
  }>(),
  { height: '14px', width: '100%', radius: '6px', lines: 1 },
)
</script>

<template>
  <div class="space-y-2" aria-hidden="true">
    <div
      v-for="n in lines"
      :key="n"
      class="animate-pulse bg-surface-3"
      :style="{ height, width: n === lines ? width : '100%', borderRadius: radius }"
    />
  </div>
</template>
