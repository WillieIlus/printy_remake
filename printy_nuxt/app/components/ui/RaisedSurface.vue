<script setup lang="ts">
withDefaults(
  defineProps<{
    as?: string
    size?: 'sm' | 'md' | 'lg'
    padded?: boolean
    interactive?: boolean
  }>(),
  { as: 'div', size: 'md', padded: true, interactive: false },
)
</script>

<template>
  <component
    :is="as"
    :class="[
      size === 'sm' ? 'neu-raised-sm' : size === 'lg' ? 'neu-raised-lg' : 'neu-raised',
      padded ? 'p-4 sm:p-5' : '',
      interactive ? 'transition hover:shadow-raised-lg' : '',
    ]"
  >
    <slot />
  </component>
</template>
