<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    message?: string
    icon?: string
    compact?: boolean
  }>(),
  { message: undefined, icon: '◌', compact: false },
)
</script>

<template>
  <div
    :class="[
      'flex flex-col items-center justify-center text-center',
      compact ? 'py-8' : 'py-14',
    ]"
  >
    <span
      class="neu-inset-sm mb-4 flex h-12 w-12 items-center justify-center text-xl text-muted"
      aria-hidden="true"
    >
      {{ icon }}
    </span>
    <h3 class="text-base font-bold text-ink">{{ title }}</h3>
    <p v-if="message" class="mt-1.5 max-w-sm text-sm text-muted">{{ message }}</p>
    <div v-if="$slots.default" class="mt-4">
      <slot />
    </div>
  </div>
</template>
