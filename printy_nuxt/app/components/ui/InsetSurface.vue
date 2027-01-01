<script setup lang="ts">
withDefaults(
  defineProps<{
    as?: string
    size?: 'sm' | 'md'
    padded?: boolean
  }>(),
  { as: 'div', size: 'md', padded: true },
)
</script>

<template>
  <component
    :is="as"
    :class="[
      size === 'sm' ? 'neu-inset-sm' : 'neu-inset',
      padded ? 'p-3 sm:p-4' : '',
    ]"
  >
    <slot />
  </component>
</template>
