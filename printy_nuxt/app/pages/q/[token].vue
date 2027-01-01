<script setup lang="ts">
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import { formatKes } from '~/utils/format'

definePageMeta({ layout: 'default', public: true })

const route = useRoute()
const token = typeof route.params.token === 'string' ? route.params.token : ''
const loading = ref(true)
const error = ref<string | null>(null)
const quote = ref<{
  reference: string
  product: string
  client_total: number
  currency: string
  manager: { first_name: string; last_name: string } | null
} | null>(null)

onMounted(async () => {
  try {
    const api = useApi()
    quote.value = await api.get(`/q/${encodeURIComponent(token)}/`)
  } catch (err) {
    error.value = (err as { message?: string }).message ?? 'This quote link is invalid.'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="container-page py-12">
    <div class="mx-auto max-w-xl text-center">
      <RaisedSurface class="p-6">
        <BaseBadge tone="brand">Printy quote</BaseBadge>
        <h1 class="mt-3 text-xl font-bold">{{ quote?.product ?? 'Your quote' }}</h1>
        <p class="mt-2 text-3xl font-bold text-brand">
          {{ quote ? formatKes(quote.client_total) : '—' }}
        </p>
        <p v-if="quote?.manager" class="mt-2 text-sm text-muted">
          From {{ quote.manager.first_name }} {{ quote.manager.last_name }}
        </p>
        <BaseButton variant="brand" class="mt-5" to="/auth/role-selection">
          Create an account to accept
        </BaseButton>
      </RaisedSurface>
      <p v-if="error" class="mt-4 text-sm font-semibold text-danger">{{ error }}</p>
      <BaseButton v-if="error" variant="ghost" class="mt-4" to="/contact">
        Contact Printy support
      </BaseButton>
    </div>
  </div>
</template>
