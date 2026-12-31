<script setup lang="ts">
import type { FileAttachment } from '~/types'
import { formatKes } from '~/utils/format'

defineProps<{ attachment: FileAttachment }>()

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
</script>

<template>
  <a
    :href="attachment.url"
    target="_blank"
    rel="noopener noreferrer"
    class="neu-inset-sm flex items-center gap-3 p-3 text-left transition hover:bg-surface-2"
  >
    <span class="neu-raised-sm flex h-9 w-9 items-center justify-center text-xs font-bold text-brand" aria-hidden="true">
      {{ attachment.name.split('.').pop()?.slice(0, 3).toUpperCase() }}
    </span>
    <span class="min-w-0 flex-1">
      <span class="block truncate text-xs font-bold text-ink">{{ attachment.name }}</span>
      <span class="block text-[10.5px] text-muted">
        {{ humanSize(attachment.size_bytes) }} · {{ attachment.content_type || 'file' }}
      </span>
    </span>
    <span class="text-xs font-bold text-brand" aria-hidden="true">↗</span>
  </a>
</template>
