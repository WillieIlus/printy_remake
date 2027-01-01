<script setup lang="ts">
// Legacy /products marketing URL. Product categories now live in /calculator.
definePageMeta({ public: true, layout: false })
const route = useRoute()
await navigateTo({ path: '/calculator', query: route.query }, { replace: true })
</script>

<template>
  <div />
</template>
