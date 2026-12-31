<script setup lang="ts">
import { computed } from 'vue'
import type { NextAction } from '~/types'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'

const props = defineProps<{
  action: NextAction | null
  needsYou?: boolean
  loading?: boolean
}>()

const emit = defineEmits<{ act: []; secondary: [] }>()

const needsYou = computed(() => props.needsYou ?? true)
</script>

<template>
  <section class="neu-raised p-4 sm:p-5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="label-caps">Current action</p>
      <BaseBadge :tone="action ? (needsYou ? 'brand' : 'neutral') : 'success'">
        {{ action ? (needsYou ? 'Needs you' : 'Waiting') : 'No action needed' }}
      </BaseBadge>
    </div>

    <template v-if="action">
      <h3 class="mt-3 text-base font-bold text-ink">{{ action.label }}</h3>
      <p v-if="action.reason" class="mt-1 text-sm text-muted">{{ action.reason }}</p>
      <div class="mt-4 flex flex-wrap gap-2">
        <BaseButton
          variant="brand"
          :disabled="action.disabled || loading"
          :loading="loading"
          @click="emit('act')"
        >
          {{ action.label }}
        </BaseButton>
        <slot name="secondary">
          <BaseButton v-if="action.method === 'GET'" variant="ghost" @click="emit('secondary')">
            View details
          </BaseButton>
        </slot>
      </div>
    </template>
    <p v-else class="mt-3 text-sm font-semibold text-success">
      Nothing is waiting on you for this stage.
    </p>

    <slot />
  </section>
</template>
