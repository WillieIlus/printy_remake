<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import PriceBreakdown from '~/components/shared/PriceBreakdown.vue'
import { useQuotesStore } from '~/stores/quotes'
import { useJobsStore } from '~/stores/jobs'
import { useToastStore } from '~/stores/toast'
import { formatKes } from '~/utils/format'

definePageMeta({ layout: 'app', role: 'manager' })

const route = useRoute()
const requestId = computed(() => Number(route.query.request ?? 0))
const ticketRef = computed(() => String(route.params.id ?? ''))

const quotes = useQuotesStore()
const jobs = useJobsStore()
const toast = useToastStore()

const selectedShopId = ref<number | null>(null)
const markupPercent = ref(20)
const clientName = ref('')
const clientPhone = ref('')
const clientEmail = ref('')
const preview = ref<Record<string, unknown> | null>(null)
const loadingPreview = ref(false)
const previewError = ref<string | null>(null)
const sending = ref(false)
const ticket = computed(() => jobs.current)
const request = computed(() => quotes.currentRequest)

const selectedMatch = computed(
  () => quotes.matches.find((m) => m.shopId === selectedShopId.value) ?? null,
)

async function load() {
  try {
    if (requestId.value) {
      await quotes.fetchProductionMatches(requestId.value)
    } else if (ticketRef.value) {
      await jobs.fetchByReference(ticketRef.value)
      if (jobs.quoteRequestId) {
        await quotes.fetchProductionMatches(jobs.quoteRequestId)
      }
    }
    if (request.value) {
      clientName.value = request.value.customer_name || clientName.value
      clientPhone.value = request.value.customer_phone || clientPhone.value
      clientEmail.value = request.value.customer_email || clientEmail.value
    }
    if (selectedShopId.value === null && quotes.matches.length) {
      const preferred = quotes.matches.find((m) => m.eligible && m.priceAvailable)
      selectedShopId.value = preferred?.shopId ?? quotes.matches[0]?.shopId ?? null
    }
  } catch (err) {
    previewError.value = (err as Error).message
  }
}

onMounted(load)

const productionCost = computed(() => selectedMatch.value?.productionCost ?? null)
const markupAmount = computed(() => {
  const cost = productionCost.value
  if (cost == null) return null
  return Math.round(((cost * markupPercent.value) / 100) * 100) / 100
})

async function loadPreview() {
  if (productionCost.value == null || markupAmount.value == null) {
    preview.value = null
    return
  }
  loadingPreview.value = true
  previewError.value = null
  try {
    const api = useApi()
    preview.value = await api.post('/pricing/quote-financials/preview/', {
      production_cost: productionCost.value,
      manager_markup: markupAmount.value,
    })
  } catch (err) {
    previewError.value = (err as Error).message ?? 'Pricing preview unavailable.'
    preview.value = null
  } finally {
    loadingPreview.value = false
  }
}

watch([selectedShopId, markupPercent], loadPreview)

const financials = computed(() => {
  const p = preview.value
  if (!p) return null
  const num = (key: string): number => Number(p[key] ?? 0)
  return {
    currency: (p.currency as string) ?? 'KES',
    subtotal: num('client_total'),
    printy_fee: num('printy_fee'),
    delivery_fee: 0,
    client_total: num('client_total'),
    shop_total: num('production_cost'),
    manager_markup: num('manager_markup'),
    manager_payout: num('manager_payout'),
    shop_payout: num('shop_payout'),
  }
})

async function sendQuote() {
  if (!request.value) return
  if (!selectedShopId.value) {
    toast.warning('Choose a production shop first')
    return
  }
  if (!clientName.value.trim() || (!clientPhone.value.trim() && !clientEmail.value.trim())) {
    toast.warning('The quote needs the client name and a phone or email')
    return
  }
  sending.value = true
  try {
    const record = await quotes.createManagerQuote({
      shop: selectedShopId.value,
      pricing_snapshot: quotes.pricingSnapshot ?? undefined,
      markup_pct: markupPercent.value,
      client_name: clientName.value.trim(),
      client_phone: clientPhone.value.trim() || undefined,
      client_email: clientEmail.value.trim() || undefined,
      send_now: true,
    })
    toast.success('Quote sent', 'The buyer receives the share link and can accept it on the Job Ticket.')
    const recordId = Number(record.id ?? 0)
    await navigateTo(recordId ? `/manager/quotes/${recordId}/share` : '/manager/jobs')
  } catch (err) {
    toast.error('Could not send the quote', (err as Error).message)
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div>
    <div class="mb-4">
      <NuxtLink to="/manager/jobs" class="text-xs font-semibold text-muted hover:text-brand">
        ← Back to Job Tickets
      </NuxtLink>
    </div>

    <BaseSkeleton v-if="quotes.loading || jobs.loadingCurrent" :lines="6" />
    <BaseErrorState
      v-else-if="quotes.error || previewError"
      :title="'Pricing unavailable'"
      :message="quotes.error ?? previewError ?? ''"
      @retry="load"
    />
    <BaseEmptyState
      v-else-if="!request && !ticket"
      title="No request selected"
      message="Open a buyer request from your work queue to price it."
    >
      <BaseButton size="sm" to="/manager">Go to work queue</BaseButton>
    </BaseEmptyState>

    <div v-else class="mt-6 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <div class="space-y-4">
        <RaisedSurface class="p-5">
          <p class="label-caps mb-3">Buyer request</p>
          <p class="text-base font-bold">
            {{ request?.spec_summary ?? ticket?.title ?? 'Print job' }}
          </p>
          <p class="text-sm text-ink-2">
            Quantity {{ request?.items?.[0]?.quantity ?? ticket?.quantity ?? '—' }}
          </p>
          <p class="mt-2 text-xs text-muted">
            Client: {{ request?.customer_name ?? ticket?.buyer?.first_name ?? '—' }}
          </p>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <div class="flex items-center justify-between">
            <p class="label-caps">Choose a print shop</p>
            <BaseBadge tone="brand">Real shop rate cards</BaseBadge>
          </div>
          <p class="mt-2 text-xs text-muted">
            Production cost comes from the shop's own rate card via the matcher.
            Shop identity is never shown to the buyer.
          </p>

          <BaseEmptyState
            v-if="!quotes.matches.length"
            class="mt-4"
            title="No matches yet"
            message="The matcher needs the request's calculator inputs."
            compact
          />
          <ul v-else class="mt-3 space-y-2">
            <li v-for="match in quotes.matches" :key="match.shopId">
              <button
                type="button"
                class="w-full text-left"
                :disabled="!match.eligible"
                @click="selectedShopId = match.shopId"
              >
                <span
                  :class="[
                    'block rounded-control p-3.5 transition',
                    selectedShopId === match.shopId ? 'neu-inset-sm' : 'neu-raised-sm',
                    match.eligible ? '' : 'opacity-50',
                  ]"
                >
                  <span class="flex items-center justify-between gap-2">
                    <span class="text-sm font-bold">{{ match.name }}</span>
                    <BaseBadge v-if="match.recommended" tone="brand">Recommended</BaseBadge>
                  </span>
                  <span class="mt-1 block text-xs text-muted">
                    {{ match.location ?? 'Nairobi' }}
                    <template v-if="match.turnaroundLabel"> · {{ match.turnaroundLabel }}</template>
                  </span>
                  <span class="mt-1 block text-xs" :class="match.priceAvailable ? 'text-ink-2' : 'text-warning'">
                    <template v-if="match.priceAvailable && match.productionCost != null">
                      Production cost {{ formatKes(match.productionCost) }}
                    </template>
                    <template v-else>{{ match.priceStatus.replace(/_/g, ' ') }}</template>
                    <template v-if="!match.eligible"> · {{ match.ineligibleReason }}</template>
                  </span>
                </span>
              </button>
            </li>
          </ul>
        </RaisedSurface>
      </div>

      <div class="space-y-4">
        <RaisedSurface class="p-5">
          <p class="label-caps mb-3">Markup and speed</p>
          <BaseInput
            v-model.number="markupPercent"
            label="Markup %"
            type="number"
            :min="0"
            :max="100"
          />
          <p class="mt-2 text-xs text-muted">
            Shop production {{ productionCost != null ? formatKes(productionCost) : '—' }} · your
            markup {{ markupAmount != null ? formatKes(markupAmount) : '—' }}.
          </p>

          <div v-if="loadingPreview" class="mt-4"><BaseSkeleton :lines="4" /></div>
          <div v-else-if="financials" class="mt-4">
            <PriceBreakdown :financials="financials" reveal-internal />
          </div>
          <p v-else class="mt-4 text-xs text-muted">
            Select a shop with a price to see the itemised split.
          </p>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <p class="label-caps mb-3">Send the quote</p>
          <div class="space-y-3">
            <BaseInput v-model="clientName" label="Client name" />
            <BaseInput v-model="clientPhone" label="Client phone (M-Pesa)" type="tel" placeholder="+254 7xx xxx xxx" />
            <BaseInput v-model="clientEmail" label="Client email (optional)" type="email" />
          </div>
          <InsetSurface class="mt-3 p-3 text-[11px] text-ink-2">
            The buyer sees only their total. The shop price, your markup and the
            Printy fee stay internal, and the split locks when the quote is sent.
          </InsetSurface>
          <BaseButton
            class="mt-4"
            variant="brand"
            block
            :loading="sending"
            :disabled="!selectedShopId || !financials"
            @click="sendQuote"
          >
            Send quote · {{ financials ? formatKes(financials.client_total) : '—' }}
          </BaseButton>
        </RaisedSurface>
      </div>
    </div>
  </div>
</template>
