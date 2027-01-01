<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    back?: string
    backLabel?: string
  }>(),
  { subtitle: undefined, back: undefined, backLabel: 'Back' },
)
</script>

<template>
  <div class="mb-6">
    <NuxtLink
      v-if="back"
      :to="back"
      class="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand"
    >
      ← {{ backLabel }}
    </NuxtLink>
    <h1 class="text-2xl font-bold tracking-tight text-ink">{{ title }}</h1>
    <p v-if="subtitle" class="mt-1.5 text-sm text-muted">{{ subtitle }}</p>
    <div v-if="$slots.actions" class="mt-4 flex flex-wrap items-center gap-2">
      <slot name="actions" />
    </div>
  </div>
</template>
