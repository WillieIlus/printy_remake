<script setup lang="ts">
const route = useRoute()
const { clear } = useToast()
const NAMES: Record<string, string> = { '': 'Home', buyer: 'Your workspace', manager: 'Manager workspace', printer: 'Production desk', admin: 'Operations', quote: 'Instant price', products: 'Printing services', about: 'About', contact: 'Contact', auth: 'Account', track: 'Track an order' }
const isPrivate = computed(() => /^\/(buyer|manager|printer|admin|q|client)(\/|$)/.test(route.path))
useHead(() => ({
  title: `${NAMES[route.path.split('/')[1] || ''] || 'Printy'} · Printy`,
  meta: [{ name: 'robots', content: isPrivate.value ? 'noindex,nofollow' : 'index,follow' }],
}))
watch(() => route.path, clear)
</script>
<template>
  <NuxtLayout><NuxtPage /></NuxtLayout>
  <ToastHost />
  <CookieBar />
</template>
