<script setup lang="ts">
import type { ArtworkVersion } from '~/types'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import { formatDateTime } from '~/utils/format'

defineProps<{ version: ArtworkVersion; current?: boolean }>()
</script>

<template>
  <article :class="['neu-raised-sm p-4', current ? 'ring-2 ring-brand' : '']">
    <div class="flex items-start gap-3">
      <div class="neu-inset-sm flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden">
        <img
          v-if="version.file_url && /\.(png|jpe?g|webp|gif)$/i.test(version.file_name)"
          :src="version.file_url"
          :alt="version.file_name"
          class="h-full w-full object-cover"
        />
        <span v-else class="text-[10px] font-bold uppercase text-brand">
          {{ version.file_name.split('.').pop()?.slice(0, 4) }}
        </span>
      </div>
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-bold text-ink">{{ version.file_name }}</p>
        <p class="text-[11px] text-muted">
          v{{ version.version }} · uploaded {{ formatDateTime(version.uploaded_at) }}
        </p>
        <p v-if="version.uploaded_by" class="text-[11px] text-muted">
          by {{ version.uploaded_by.first_name }} {{ version.uploaded_by.last_name }}
        </p>
        <div class="mt-2 flex flex-wrap gap-1.5">
          <BaseBadge :tone="version.review_status === 'approved' ? 'success' : version.review_status === 'rejected' ? 'danger' : 'neutral'">
            Review: {{ version.review_status }}
          </BaseBadge>
          <BaseBadge :tone="version.approval_status === 'approved' ? 'success' : version.approval_status === 'rejected' ? 'danger' : 'neutral'">
            {{ version.approval_status === 'approved' ? 'Approved' : version.approval_status === 'rejected' ? 'Rejected' : 'Approval pending' }}
          </BaseBadge>
          <BaseBadge v-if="version.was_sent_to_printer" tone="brand">Sent to printer</BaseBadge>
          <BaseBadge v-if="current" tone="ink">Active production version</BaseBadge>
        </div>
      </div>
    </div>
    <p v-if="version.note" class="mt-2 border-t border-line pt-2 text-[11px] text-ink-2">{{ version.note }}</p>
    <slot />
  </article>
</template>
