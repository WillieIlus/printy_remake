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
    title ? `${title} — Printy` : 'Printy — Your printing, managed',
  htmlAttrs: { lang: 'en-KE' },
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' },
    {
      name: 'description',
      content:
        'Get a clear quotation, work with a dedicated print manager and follow your order from requirements to handover. Printy holds your payment in custody and releases payouts only after the job is completed, or a dispute is decided.',
    },
    { name: 'theme-color', content: '#172B36' },
  ],
  link: [
    { rel: 'icon', href: '/favicon.ico' },
    { rel: 'icon', type: 'image/svg+xml', href: '/logo-mark.svg' },
  ],
})
</script>

<template>
  <div class="min-h-screen bg-cream text-ink">
    <NuxtLayout :name="layoutName">
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>
