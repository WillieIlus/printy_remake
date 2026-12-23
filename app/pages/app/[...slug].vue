<script setup lang="ts">
// The backend's notification and email links use /app/... paths.
const route = useRoute()
await navigateTo(appRoute(route.fullPath) || '/', { replace: true })
</script>
<template><div /></template>
