<script setup lang="ts">
// Legacy /join entry; role selection now lives under /auth/role-selection.
definePageMeta({ public: true, layout: false })
const route = useRoute()
await navigateTo({ path: '/auth/role-selection', query: route.query }, { replace: true })
</script>

<template>
  <div />
</template>
