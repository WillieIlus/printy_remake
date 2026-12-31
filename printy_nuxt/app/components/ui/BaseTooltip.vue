<script setup lang="ts">
withDefaults(defineProps<{ text: string; side?: 'top' | 'bottom' }>(), {
  side: 'top',
})
</script>

<template>
  <span class="group relative inline-flex">
    <slot />
    <span
      role="tooltip"
      :class="[
        'pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-chip bg-ink px-2.5 py-1 text-[10.5px] font-semibold text-surface opacity-0 transition group-hover:opacity-100',
        side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2',
      ]"
    >
      {{ text }}
    </span>
  </span>
</template>
