<script setup lang="ts">
// Legacy /register URL; canonical buyer registration is /auth/register/buyer.
definePageMeta({ public: true, layout: false })
const route = useRoute()
await navigateTo({ path: '/auth/register/buyer', query: route.query }, { replace: true })
</script>

<template>
  <div />
</template>
