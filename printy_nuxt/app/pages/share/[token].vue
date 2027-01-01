<script setup lang="ts">
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseLoader from '~/components/ui/BaseLoader.vue'
import PriceBreakdown from '~/components/shared/PriceBreakdown.vue'
import { formatKes } from '~/utils/format'

definePageMeta({ layout: 'default', public: true })

const route = useRoute()
const token = typeof route.params.token === 'string' ? route.params.token : ''

const loading = ref(true)
const error = ref<string | null>(null)
const quote = ref<{
  reference: string
  item: { product: string; quantity: number; size: string | null; paper: string | null; gsm: string | null }
  financials: { currency: string; client_total: number; subtotal: number; delivery_fee: number; printy_fee: number }
  due_date: string | null
  manager: { first_name: string; last_name: string } | null
  status: string
} | null>(null)
const accepting = ref(false)

async function load() {
  loading.value = true
  error.value = null
  try {
    const api = useApi()
    quote.value = await api.get(`/share/${encodeURIComponent(token)}/`)
  } catch (err) {
    error.value = (err as { message?: string }).message ?? 'This shared quote is unavailable.'
  } finally {
    loading.value = false
  }
}

onMounted(load)

async function accept() {
  if (!quote.value) return
  accepting.value = true
  try {
    const api = useApi()
    await api.post(`/q/${encodeURIComponent(token)}/accept/`)
    await navigateTo('/auth/role-selection?quote=accepted')
  } catch (err) {
    error.value = (err as { message?: string }).message ?? 'Could not accept this quote.'
  } finally {
    accepting.value = false
  }
}
</script>

<template>
  <div class="container-page py-10 lg:py-16">
    <div class="mx-auto max-w-2xl">
      <p class="eyebrow">Shared quote</p>
      <h1 class="mt-1 text-2xl font-bold tracking-tight">Your quotation from Printy</h1>

      <div v-if="loading" class="mt-6"><BaseLoader :size="22" label="Loading quote" /></div>

      <BaseErrorState
        v-else-if="error"
        class="mt-6"
        title="Quote unavailable"
        :message="error"
        @retry="load"
      />

      <RaisedSurface v-else-if="quote" class="mt-6 p-5 sm:p-6">
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-xs font-bold text-brand">{{ quote.reference }}</p>
            <h2 class="mt-1 text-xl font-bold">{{ quote.item.product }}</h2>
            <p class="text-sm text-muted">
              {{ quote.item.quantity }} pcs
              <template v-if="quote.item.size"> · {{ quote.item.size }}</template>
              <template v-if="quote.item.paper"> · {{ quote.item.paper }}</template>
              <template v-if="quote.item.gsm"> {{ quote.item.gsm }}</template>
            </p>
          </div>
          <BaseBadge tone="brand">{{ quote.status }}</BaseBadge>
        </div>

        <div class="mt-5">
          <PriceBreakdown :financials="quote.financials" />
        </div>

        <p v-if="quote.manager" class="mt-4 text-sm text-ink-2">
          Prepared by {{ quote.manager.first_name }} {{ quote.manager.last_name }}, your
          Printy manager.
        </p>

        <BaseButton
          variant="brand"
          size="lg"
          block
          class="mt-5"
          :loading="accepting"
          @click="accept"
        >
          Accept quote · {{ formatKes(quote.financials.client_total) }}
        </BaseButton>
        <p class="mt-2 text-center text-[11px] text-muted">
          Accepting locks the price and starts the Payment stage. Printy holds the
          money in custody.
        </p>
      </RaisedSurface>
    </div>
  </div>
</template>
