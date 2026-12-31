<script setup lang="ts">
import type { ArtworkVersion } from '~/types'
import ArtworkCard from './ArtworkCard.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'

defineProps<{ versions: ArtworkVersion[]; activeId?: number | null }>()
</script>

<template>
  <section>
    <p class="label-caps mb-3">Version history</p>
    <BaseEmptyState
      v-if="!versions.length"
      title="No artwork yet"
      message="No file has been added to this Job Ticket."
      compact
    />
    <ol v-else class="space-y-3">
      <li v-for="version in versions" :key="version.id">
        <ArtworkCard :version="version" :current="version.id === activeId || version.is_active" />
      </li>
    </ol>
  </section>
</template>
