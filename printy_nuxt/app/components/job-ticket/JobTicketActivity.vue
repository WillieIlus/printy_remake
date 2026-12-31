<script setup lang="ts">
import StageActivityList from './StageActivityList.vue'
import type { ProductionActivityState } from '~/types'

defineProps<{ activities: ProductionActivityState[]; note?: string }>()
</script>

<template>
  <section class="neu-raised p-4 sm:p-5">
    <p class="label-caps mb-3">Production workflow</p>
    <StageActivityList v-if="activities.length" :activities="activities" />
    <p v-else class="text-sm text-muted">No production activity recorded yet.</p>
    <p v-if="note" class="mt-3 border-t border-line pt-3 text-xs text-muted">{{ note }}</p>
    <slot />
  </section>
</template>
