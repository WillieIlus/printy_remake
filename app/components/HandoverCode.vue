<script setup lang="ts">
defineProps<{ code: string; received?: boolean }>()
</script>
<template>
  <div class="rounded-lg border border-line bg-canvas p-4">
    <p class="mini-label">Handover code</p>
    <p class="mt-1 text-2xl font-bold tracking-[.18em] text-ink">{{ code }}</p>
    <p class="mt-1 text-sm text-muted">{{ received ? 'The client typed this code. The job is complete.' : 'It goes with the parcel. The client types it when the parcel arrives, and that completes the job.' }}</p>
  </div>
</template>
