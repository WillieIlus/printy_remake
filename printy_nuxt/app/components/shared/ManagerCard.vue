<script setup lang="ts">
import type { ManagerSummary } from '~/types'
import BaseAvatar from '~/components/ui/BaseAvatar.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import { formatKes } from '~/utils/format'

const props = defineProps<{ manager: ManagerSummary; selectable?: boolean }>()
const emit = defineEmits<{ choose: []; chosen: [] }>()
</script>

<template>
  <article
    :class="[
      'neu-raised-sm relative p-4',
      manager.chosen ? 'ring-2 ring-brand' : '',
    ]"
  >
    <span
      v-if="manager.recommended"
      class="absolute -right-px -top-px rounded-bl-control rounded-tr-panel bg-brand px-2 py-1 text-[10px] font-bold text-white"
    >
      Recommended
    </span>

    <div class="flex items-start gap-3">
      <BaseAvatar :name="manager.name" :src="manager.avatar_url" size="lg" />
      <div class="min-w-0 flex-1">
        <p class="text-sm font-bold text-ink">{{ manager.name }}</p>
        <p class="text-[11px] font-semibold text-muted">
          {{ manager.verified ? 'Verified' : 'New on Printy' }}
          <template v-if="manager.job_count"> · {{ manager.job_count }} Job Tickets</template>
        </p>
        <dl class="mt-2 space-y-1 text-xs text-ink-2">
          <div class="flex justify-between gap-2">
            <dt class="text-muted">Availability</dt>
            <dd class="font-semibold">{{ manager.availability }}</dd>
          </div>
          <div class="flex justify-between gap-2">
            <dt class="text-muted">Turnaround</dt>
            <dd class="font-semibold">{{ manager.turnaround ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-2">
            <dt class="text-muted">Estimated price</dt>
            <dd class="font-bold text-brand">{{ formatKes(manager.estimated_price) }}</dd>
          </div>
        </dl>
      </div>
    </div>

    <div v-if="selectable" class="mt-3">
      <BaseButton
        v-if="manager.chosen"
        size="sm"
        variant="brand"
        block
        disabled
      >
        Chosen ✓
      </BaseButton>
      <BaseButton v-else size="sm" block @click="emit('choose')">
        Choose {{ manager.name.split(' ')[0] }}
      </BaseButton>
    </div>
    <slot />
  </article>
</template>
