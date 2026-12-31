<script setup lang="ts">
import type { PrinterSummary } from '~/types'
import BaseAvatar from '~/components/ui/BaseAvatar.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import { formatKes } from '~/utils/format'

defineProps<{ printer: PrinterSummary; selectable?: boolean }>()
const emit = defineEmits<{ choose: [] }>()
</script>

<template>
  <article class="neu-raised-sm p-4">
    <div class="flex items-start gap-3">
      <BaseAvatar :name="printer.name" size="lg" tone="dark" />
      <div class="min-w-0 flex-1">
        <p class="text-sm font-bold text-ink">{{ printer.name }}</p>
        <div class="mt-1 flex flex-wrap gap-1.5">
          <BaseBadge :tone="printer.in_stock ? 'success' : 'neutral'">
            {{ printer.in_stock ? 'Paper in stock' : 'Stock check needed' }}
          </BaseBadge>
          <BaseBadge v-if="printer.capability_score" tone="brand">
            Match {{ printer.capability_score }}%
          </BaseBadge>
        </div>
        <p class="mt-2 text-xs text-ink-2">
          Production cost <span class="font-bold">{{ formatKes(printer.production_cost) }}</span>
          <span class="text-muted"> · Total {{ formatKes(printer.estimated_total) }}</span>
        </p>
        <p class="text-xs text-muted">{{ printer.turnaround }}</p>
        <p v-if="printer.finishing.length" class="mt-1 text-[11px] text-muted">
          {{ printer.finishing.join(' · ') }}
        </p>
      </div>
    </div>
    <BaseButton v-if="selectable" size="sm" class="mt-3" block @click="emit('choose')">
      Select shop
    </BaseButton>
  </article>
</template>
