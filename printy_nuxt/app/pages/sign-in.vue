<script setup lang="ts">
// Legacy top-level sign-in URL; canonical page is /auth/sign-in.
definePageMeta({ public: true, layout: false })
const route = useRoute()
await navigateTo({ path: '/auth/sign-in', query: route.query }, { replace: true })
</script>

<template>
  <div />
</template>
