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
import BaseTextarea from '~/components/ui/BaseTextarea.vue'
import PriceBreakdown from '~/components/shared/PriceBreakdown.vue'
import { useJobsStore } from '~/stores/jobs'
import { useToastStore } from '~/stores/toast'
import { formatKes } from '~/utils/format'

definePageMeta({ layout: 'app', role: 'manager' })

const route = useRoute()
const requestId = computed(() => Number(route.query.request ?? 0))
const ticketRef = computed(() => String(route.params.id ?? ''))

const jobs = useJobsStore()
const toast = useToastStore()
const api = useApi()

/*
  Manager pricing — the live printy.ke flow, verified against printy_api:
  1. `GET /dashboard/partner/quotes/<id>/` — the assigned request.
  2. `POST /dashboard/partner/quotes/<id>/shop-options/` — production shops
     priced from their live rate cards.
  3. `POST /dashboard/manager/quote-requests/<id>/preview-pricing/`
     {shop_id, markup_pct, specs} — the authoritative breakdown (production
     cost, Printy fee, manager payout, buyer total — all in one response).
  4. `POST /dashboard/partner/quotes/<id>/prepare/` freezes the calculation,
     then `POST /dashboard/partner/quotes/<id>/send-to-client/` sends it.
*/

interface ShopOption {
  shopId: number
  shopName: string
  shopSlug: string
  shopLocation: string
  canProduce: boolean
  eligible: boolean
  ineligibleReason: string
  priceAvailable: boolean
  priceStatus: string
  productionCost: number | null
  printerQuotedPrice: number | null
  recommended: boolean
  turnaroundLabel: string
  previewSnapshot: Record<string, unknown> | null
}

interface QuoteDetail {
  id: number
  product: string
  customer_name: string
  client_name: string
  client_phone: string
  client_email: string
  status: string
  status_label: string
  managed_job: { reference: string; title: string } | null
  client_request: Record<string, unknown> | null
  request_snapshot: Record<string, unknown> | null
  latest_response: Record<string, unknown> | null
}

const quote = ref<QuoteDetail | null>(null)
const options = ref<ShopOption[]>([])
const optionsLoading = ref(false)
const optionsError = ref<string | null>(null)
const selectedShopId = ref<number | null>(null)
const markupPercent = ref(25)
const note = ref('')
const livePreview = ref<Record<string, unknown> | null>(null)
const loadingPreview = ref(false)
const previewError = ref<string | null>(null)
const sending = ref(false)
const loadError = ref<string | null>(null)
const sent = ref(false)

let previewTimer: ReturnType<typeof setTimeout> | undefined

function mapOption(row: Record<string, unknown>): ShopOption {
  return {
    shopId: Number(row.shop_id ?? 0),
    shopName: String(row.shop_name ?? row.shop_display_name ?? 'Print shop'),
    shopSlug: String(row.shop_slug ?? ''),
    shopLocation: String(row.shop_location ?? row.location_area ?? ''),
    canProduce: row.can_produce !== false,
    eligible: row.eligible === true,
    ineligibleReason: String(row.ineligible_reason ?? ''),
    priceAvailable: row.price_available === true,
    priceStatus: String(row.price_status ?? ''),
    productionCost: row.production_cost != null ? Number(row.production_cost) : null,
    printerQuotedPrice: row.printer_quoted_price != null ? Number(row.printer_quoted_price) : null,
    recommended: row.is_recommended === true,
    turnaroundLabel: String(row.turnaround_label ?? ''),
    previewSnapshot: (row.preview_snapshot ?? null) as Record<string, unknown> | null,
  }
}

async function resolveRequestId(): Promise<number> {
  if (requestId.value) return requestId.value
  if (!ticketRef.value) return 0
  await jobs.fetchByReference(ticketRef.value)
  return Number(jobs.quoteRequestId ?? 0)
}

async function load() {
  loadError.value = null
  optionsError.value = null
  try {
    const id = await resolveRequestId()
    if (!id) {
      loadError.value = 'Open a buyer request from your work queue to price it.'
      return
    }
    const data = await api.get<{ quote: QuoteDetail }>(`/dashboard/partner/quotes/${id}/`)
    quote.value = data.quote
    await loadOptions(id)
  } catch (err) {
    loadError.value = (err as { message?: string }).message ?? 'Could not load this request.'
  }
}

async function loadOptions(id: number) {
  optionsLoading.value = true
  try {
    const data = await api.post<{ results: Record<string, unknown>[] }>(
      `/dashboard/partner/quotes/${id}/shop-options/`,
      {},
    )
    options.value = (data.results ?? []).map(mapOption)
    if (selectedShopId.value === null) {
      const preferred = options.value.find((o) => o.eligible && o.priceAvailable)
      selectedShopId.value = preferred?.shopId ?? options.value.find((o) => o.eligible)?.shopId ?? null
    }
  } catch (err) {
    optionsError.value = (err as { message?: string }).message ?? 'Could not load production shops.'
  } finally {
    optionsLoading.value = false
  }
}

const selectedOption = computed(
  () => options.value.find((o) => o.shopId === selectedShopId.value) ?? null,
)
const productionCost = computed(
  () =>
    Number((livePreview.value as Record<string, unknown> | null)?.production_cost ?? 0) ||
    selectedOption.value?.productionCost ||
    null,
)
const markupAmount = computed(() => {
  const cost = productionCost.value
  if (cost == null) return null
  return Math.round(((cost * markupPercent.value) / 100) * 100) / 100
})

async function loadPreview() {
  const id = quote.value?.id
  if (!id || !selectedShopId.value) {
    livePreview.value = null
    return
  }
  loadingPreview.value = true
  previewError.value = null
  try {
    const data = await api.post<Record<string, unknown>>(
      `/dashboard/manager/quote-requests/${id}/preview-pricing/`,
      {
        shop_id: selectedShopId.value,
        markup_pct: Number(markupPercent.value) || 0,
        specs: {},
      },
    )
    livePreview.value = (data.breakdown ?? null) as Record<string, unknown> | null
  } catch (err) {
    previewError.value = (err as { message?: string }).message ?? 'Pricing preview unavailable.'
    livePreview.value = null
  } finally {
    loadingPreview.value = false
  }
}

watch([selectedShopId, markupPercent], () => {
  // Live pricing is server-calculated: browser only (docs/decisions.md #22).
  if (!import.meta.client) return
  clearTimeout(previewTimer)
  previewTimer = setTimeout(loadPreview, 300)
})

const financials = computed(() => {
  const p = livePreview.value
  if (!p) return null
  const num = (key: string): number => Number(p[key] ?? 0)
  const clientTotal = num('client_total') || num('manager_total_to_client')
  return {
    currency: 'KES',
    subtotal: clientTotal,
    printy_fee: num('printy_fee'),
    delivery_fee: 0,
    client_total: clientTotal,
    shop_total: num('production_cost') || num('printer_total'),
    manager_markup: num('markup_amount'),
    manager_payout: num('broker_payout') || num('manager_payout'),
    shop_payout: num('printer_payout') || num('shop_payout'),
  }
})

const quantity = computed(() => {
  const asked = (quote.value?.client_request ?? {}) as Record<string, unknown>
  return Number(asked.quantity ?? 0) || null
})

async function prepareAndSend() {
  const id = quote.value?.id
  if (!id) return
  const option = selectedOption.value
  if (!option) {
    toast.warning('Choose a production shop first')
    return
  }
  sending.value = true
  try {
    // Freeze the exact calculation on screen, then send that preparation.
    await api.post(`/dashboard/partner/quotes/${id}/prepare/`, {
      shop: option.shopId,
      pricing_snapshot: {
        currency: 'KES',
        selected_shops: [
          {
            id: option.shopId,
            slug: option.shopSlug,
            preview: option.previewSnapshot ?? undefined,
          },
        ],
      },
      markup_pct: String(markupPercent.value),
      note: note.value || undefined,
    })
    await api.post(`/dashboard/partner/quotes/${id}/send-to-client/`, {})
    sent.value = true
    toast.success('Quote sent', 'The buyer sees their total on the Job Ticket — the split is locked.')
    await navigateTo('/manager/jobs')
  } catch (err) {
    toast.error('Could not send the quote', (err as { message?: string }).message)
  } finally {
    sending.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <div class="mb-4">
      <NuxtLink to="/manager/jobs" class="text-xs font-semibold text-muted hover:text-brand">
        ← Back to Job Tickets
      </NuxtLink>
    </div>

    <BaseSkeleton v-if="optionsLoading && !options.length" :lines="6" />
    <BaseErrorState
      v-else-if="loadError || optionsError"
      title="Pricing unavailable"
      :message="loadError ?? optionsError ?? ''"
      @retry="load"
    />
    <BaseEmptyState
      v-else-if="!quote"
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
            {{ quote.product || quote.managed_job?.title || 'Print job' }}
          </p>
          <p class="text-sm text-ink-2">
            Quantity {{ quantity ?? '—' }}
            <template v-if="quote.managed_job"> · {{ quote.managed_job.reference }}</template>
          </p>
          <p class="mt-2 text-xs text-muted">
            Client: {{ quote.client_name || quote.customer_name || '—' }}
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
            v-if="!options.length"
            class="mt-4"
            title="No matches yet"
            message="No active printer can price this spec yet."
            compact
          />
          <ul v-else class="mt-3 space-y-2">
            <li v-for="option in options" :key="option.shopId">
              <button
                type="button"
                class="w-full text-left"
                :disabled="!option.eligible"
                @click="selectedShopId = option.shopId"
              >
                <span
                  :class="[
                    'block rounded-control p-3.5 transition',
                    selectedShopId === option.shopId ? 'neu-inset-sm' : 'neu-raised-sm',
                    option.eligible ? '' : 'opacity-50',
                  ]"
                >
                  <span class="flex items-center justify-between gap-2">
                    <span class="text-sm font-bold">{{ option.shopName }}</span>
                    <BaseBadge v-if="option.recommended" tone="brand">Recommended</BaseBadge>
                  </span>
                  <span class="mt-1 block text-xs text-muted">
                    {{ option.shopLocation || 'Nairobi' }}
                    <template v-if="option.turnaroundLabel"> · {{ option.turnaroundLabel }}</template>
                  </span>
                  <span class="mt-1 block text-xs" :class="option.priceAvailable ? 'text-ink-2' : 'text-warning'">
                    <template v-if="option.priceAvailable && option.productionCost != null">
                      Production cost {{ formatKes(option.productionCost) }}
                    </template>
                    <template v-else>{{ option.priceStatus.replace(/_/g, ' ') }}</template>
                    <template v-if="!option.eligible"> · {{ option.ineligibleReason }}</template>
                  </span>
                </span>
              </button>
            </li>
          </ul>
        </RaisedSurface>
      </div>

      <div class="space-y-4">
        <RaisedSurface class="p-5">
          <p class="label-caps mb-3">Markup and margin</p>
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
          <p class="text-sm text-ink-2">
            To <span class="font-bold">{{ quote.client_name || quote.customer_name }}</span>
            <template v-if="quote.client_phone"> · {{ quote.client_phone }}</template>
          </p>
          <div class="mt-3">
            <BaseTextarea
              v-model="note"
              label="Note to the buyer (optional)"
              placeholder="Anything the buyer should know about this quote…"
              :rows="2"
            />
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
            @click="prepareAndSend"
          >
            Prepare and send · {{ financials ? formatKes(financials.client_total) : '—' }}
          </BaseButton>
        </RaisedSurface>
      </div>
    </div>
  </div>
</template>
