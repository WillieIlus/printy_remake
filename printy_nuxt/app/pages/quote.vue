<script setup lang="ts">
// Legacy /quote URL (the calculator moved to /calculator). This explicit route
// also prevents the [legal] catch-all's validate from 404ing before redirect.
definePageMeta({ public: true, layout: false })
const route = useRoute()
await navigateTo({ path: '/calculator', query: route.query }, { replace: true })
</script>

<template>
  <div />
</template>
