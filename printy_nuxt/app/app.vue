<script setup lang="ts">
import { onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'

const auth = useAuthStore()
const route = useRoute()
const layoutName = computed(
  () => (route.meta.layout as 'default' | 'auth' | 'app' | false | undefined) ?? 'default',
)

onMounted(() => {
  if (!auth.bootstrapped) {
    void auth.fetchSession()
  }
})

useHead({
  titleTemplate: (title?: string) =>
    title ? `${title} · Printy` : 'Printy — Managed printing in Kenya',
  htmlAttrs: { lang: 'en-KE' },
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' },
    {
      name: 'description',
      content:
        'One Job Ticket from quote to doorstep. Managed printing in Kenya: quote, payment, artwork, production and delivery in a single ticket.',
    },
  ],
  link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
})
</script>

<template>
  <div class="min-h-screen bg-cream text-ink">
    <NuxtLayout :name="layoutName">
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>
