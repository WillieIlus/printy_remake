<script setup lang="ts">
defineProps<{ loading?: boolean; error?: string; empty?: boolean; emptyText?: string }>()
defineEmits<{ retry: [] }>()
</script>
<template>
  <div v-if="loading" class="px-5 py-10 text-center text-sm text-muted" role="status">Loading…</div>
  <div v-else-if="error" class="px-5 py-10 text-center" role="alert">
    <p class="text-sm text-danger">{{ error }}</p>
    <button type="button" class="btn btn-secondary mt-3" @click="$emit('retry')">Try again</button>
  </div>
  <div v-else-if="empty" class="px-5 py-10 text-center text-sm text-muted">{{ emptyText || 'Nothing here yet.' }}<slot name="empty" /></div>
  <slot v-else />
</template>
