<script setup lang="ts">
defineProps<{ status?: string | null; label?: string | null }>()
</script>
<template>
  <span v-if="status || label" :class="['status', tone(status || label)]">{{ label || words(status) }}</span>
</template>
