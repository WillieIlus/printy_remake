<script setup lang="ts">
// Public instant-price calculator. No account is needed to configure a job or see the indicative estimate.
// Submitting asks for name and email, then saves a pending request until the email link is verified.
const route = useRoute()
const initialProductId = computed(() => (typeof route.query.product === 'string' ? route.query.product : ''))
</script>
<template>
  <PublicShell>
    <QuoteRequestForm public-mode :initial-product-id="initialProductId" />
  </PublicShell>
</template>
