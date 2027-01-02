<script setup lang="ts">
import { computed, resolveComponent } from 'vue'
import BaseLoader from './BaseLoader.vue'

const props = withDefaults(
  defineProps<{
    variant?: 'brand' | 'raised' | 'ghost' | 'danger' | 'dark'
    size?: 'sm' | 'md' | 'lg'
    type?: 'button' | 'submit' | 'reset'
    block?: boolean
    disabled?: boolean
    loading?: boolean
    to?: string
    href?: string
  }>(),
  {
    variant: 'raised',
    size: 'md',
    type: 'button',
    block: false,
    disabled: false,
    loading: false,
  },
)

const classes = computed(() => {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold transition disabled:cursor-not-allowed disabled:opacity-55'
  const sizes = {
    sm: 'min-h-[32px] rounded-chip px-3 text-xs',
    md: 'min-h-[42px] rounded-control px-4 text-sm',
    lg: 'min-h-[50px] rounded-control px-6 text-base',
  }[props.size]
  const variants = {
    brand: 'neu-btn-brand',
    raised: 'neu-btn text-ink',
    ghost:
      'rounded-control border border-transparent px-3 text-ink-2 hover:bg-surface-2',
    danger: 'neu-btn text-danger',
    dark: 'rounded-control bg-ink px-4 text-surface shadow-raised-sm hover:brightness-110',
  }[props.variant]
  return [base, sizes, variants, props.block ? 'w-full' : '']
})

// Resolve NuxtLink as a component. The string 'NuxtLink' renders as an unknown
// <nuxtlink> element in <component :is>, so router buttons did nothing on click.
const linkComponent = resolveComponent('NuxtLink')
const is = computed(() => (props.to ? linkComponent : props.href ? 'a' : 'button'))
</script>

<template>
  <component
    :is="is"
    :to="to"
    :href="href"
    :type="to || href ? undefined : type"
    :disabled="disabled || loading"
    :class="classes"
    :aria-busy="loading || undefined"
  >
    <BaseLoader v-if="loading" :size="16" aria-hidden="true" />
    <slot />
  </component>
</template>
