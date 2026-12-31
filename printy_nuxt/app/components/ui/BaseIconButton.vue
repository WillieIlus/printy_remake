<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string
    size?: 'sm' | 'md'
    variant?: 'raised' | 'brand' | 'ghost'
    disabled?: boolean
    active?: boolean
  }>(),
  { size: 'md', variant: 'raised', disabled: false, active: false },
)
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :title="label"
    :disabled="disabled"
    :class="[
      'inline-flex items-center justify-center rounded-control transition',
      'focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50',
      size === 'sm' ? 'h-8 w-8' : 'h-10 w-10',
      variant === 'brand'
        ? 'neu-btn-brand'
        : variant === 'ghost'
          ? 'hover:bg-surface-2'
          : 'neu-btn',
      active ? 'shadow-inset' : '',
    ]"
  >
    <slot />
  </button>
</template>
