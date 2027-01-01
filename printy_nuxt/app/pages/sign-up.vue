<script setup lang="ts">
// Legacy top-level sign-up URL; new accounts start on the buyer registration.
definePageMeta({ public: true, layout: false })
const route = useRoute()
await navigateTo({ path: '/auth/register/buyer', query: route.query }, { replace: true })
</script>

<template>
  <div />
</template>
