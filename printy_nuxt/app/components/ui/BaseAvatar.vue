<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    name?: string | null
    src?: string | null
    size?: 'xs' | 'sm' | 'md' | 'lg'
    tone?: 'light' | 'dark' | 'brand'
  }>(),
  { name: null, src: null, size: 'md', tone: 'light' },
)

const sizes = {
  xs: 'h-7 w-7 text-2xs',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-base',
}

const tones = {
  light: 'bg-surface-2 text-ink',
  dark: 'bg-ink text-surface',
  brand: 'bg-brand text-white',
}

const initials = computed(() => {
  if (!props.name) return '—'
  return props.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
})
</script>

<template>
  <img
    v-if="src"
    :src="src"
    :alt="name || 'Avatar'"
    :class="['shrink-0 rounded-full object-cover', sizes[size]]"
  />
  <span
    v-else
    :class="[
      'inline-flex shrink-0 items-center justify-center rounded-full font-bold',
      sizes[size],
      tones[tone],
    ]"
    :aria-label="name || 'Avatar'"
    role="img"
  >
    {{ initials }}
  </span>
</template>
