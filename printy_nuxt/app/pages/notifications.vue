<script setup lang="ts">
// Legacy top-level notifications URL; the buyer inbox now lives in the workspace.
definePageMeta({ public: true, layout: false })
const route = useRoute()
await navigateTo({ path: '/buyer/notifications', query: route.query }, { replace: true })
</script>

<template>
  <div />
</template>
