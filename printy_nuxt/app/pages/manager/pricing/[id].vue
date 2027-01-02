<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import BaseTextarea from '~/components/ui/BaseTextarea.vue'
import PriceBreakdown from '~/components/shared/PriceBreakdown.vue'
import TicketStageRail from '~/components/job-ticket/TicketStageRail.vue'
import TicketStagePanel from '~/components/job-ticket/TicketStagePanel.vue'
import TicketActionPanel from '~/components/job-ticket/TicketActionPanel.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import { useJobsStore } from '~/stores/jobs'
import { useToastStore } from '~/stores/toast'
import { timeAgo } from '~/utils/ago'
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
    // Load the ticket too so the stage rail / stage panel have live data.
    const ref = data.quote.managed_job?.reference
    if (ref) await jobs.fetchByReference(ref).catch(() => null)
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
  return Number(asked.quantity ?? 0) || Number(jobs.current?.quantity ?? 0) || null
})

/** Spec summary line under the title, from whatever the request carries. */
const specLine = computed(() => {
  const asked = (quote.value?.client_request ?? {}) as Record<string, unknown>
  const parts: string[] = []
  for (const key of ['size', 'dimensions', 'material', 'stock', 'sides', 'colours', 'color', 'finishings', 'finishing']) {
    const v = asked[key]
    if (v != null && v !== '' && v !== 'none') parts.push(String(v))
  }
  const spec = String(asked.summary ?? asked.spec_summary ?? '')
  if (spec) parts.unshift(spec)
  return parts.join(' · ')
})

/** Sent state — the workspace becomes the "quote sent, awaiting buyer" view. */
const isSent = computed(() => {
  const st = String(quote.value?.status ?? '')
  return Boolean(st) && !['pending', 'draft', 'preparing', 'calculating', 'failed'].includes(st)
})

const sentTotal = computed(() => {
  const resp = (quote.value?.latest_response ?? null) as Record<string, unknown> | null
  const fromResp = resp ? Number(resp.client_total ?? resp.total ?? 0) : 0
  return fromResp || Number((quote.value as unknown as Record<string, unknown> | null)?.client_total ?? 0) || null
})

const sentAt = computed(() => {
  const resp = (quote.value?.latest_response ?? null) as Record<string, unknown> | null
  const iso = (resp?.sent_at ?? resp?.created_at ?? null) as string | null
  return iso ?? null
})

/** Buyer-facing quote card (screen 12's "What the buyer sees"). */
const buyerView = computed(() => {
  const resp = (quote.value?.latest_response ?? null) as Record<string, unknown> | null
  if (!isSent.value || !resp) return null
  const asked = (quote.value?.client_request ?? {}) as Record<string, unknown>
  const num = (k: string) => Number(resp[k] ?? 0)
  const total = num('client_total') || num('total') || sentTotal.value
  if (!total) return null
  return {
    spec: `${quantity.value ? `${quantity.value} × ` : ''}${quote.value?.product || 'Print job'}${specLine.value ? ` · ${specLine.value}` : ''}`,
    note: String(resp.note ?? ''),
    total,
    sentAt: sentAt.value,
  }
})

const ticketCurrent = computed(() => jobs.current)

/** Screen 12's share row — the buyer-facing quote link. */
const shareUrl = computed(() => {
  const token = ticketCurrent.value?.quote?.share_token
  if (!token || !import.meta.client) return null
  return `${window.location.origin}/share/${token}`
})

async function copyShareLink() {
  if (!shareUrl.value) return
  try {
    await navigator.clipboard.writeText(shareUrl.value)
    toast.success('Link copied', 'Share only with the buyer — it opens this same Job Ticket.')
  } catch {
    toast.error('Could not copy the link')
  }
}

function shareOnWhatsApp() {
  if (!shareUrl.value) return
  const text = encodeURIComponent(`Your Printy quote is ready: ${shareUrl.value}`)
  window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener')
}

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

    <template v-else>
      <!-- Ticket header (screen 11): reference, title, spec, stage badge -->
      <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p class="text-xs font-bold text-brand">{{ quote.managed_job?.reference || `Request #${quote.id}` }}</p>
          <h1 class="mt-0.5 text-xl font-bold tracking-tight">
            {{ quantity ? `${quantity} ` : '' }}{{ quote.product || quote.managed_job?.title || 'Print job' }}
          </h1>
          <p v-if="specLine" class="mt-1 text-xs text-muted">{{ specLine }}</p>
          <p class="mt-1 text-xs text-muted">
            Client: <span class="font-semibold text-ink-2">{{ quote.client_name || quote.customer_name || '—' }}</span>
            <template v-if="quote.client_phone"> · {{ quote.client_phone }}</template>
          </p>
        </div>
        <BaseBadge :tone="isSent ? 'success' : 'brand'">
          {{ isSent ? 'QUOTE SENT · WITH BUYER' : 'IN QUOTE · WITH YOU' }}
        </BaseBadge>
      </div>

      <TicketStageRail v-if="ticketCurrent" :ticket="ticketCurrent" class="mb-4" />

      <TicketStagePanel v-if="ticketCurrent" :ticket="ticketCurrent" class="mb-4" />

      <!-- ============ SENT: awaiting-buyer view (screen 12) ============ -->
      <div v-if="isSent" class="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div class="space-y-4">
          <TicketActionPanel :ticket="ticketCurrent" />

          <RaisedSurface v-if="buyerView" class="p-5">
            <div class="flex items-center justify-between gap-3">
              <p class="label-caps mb-0">What the buyer sees</p>
              <BaseBadge tone="ink">BUYER-FACING QUOTE</BaseBadge>
            </div>
            <dl class="mt-4 space-y-2.5 text-xs">
              <div class="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <dt class="text-muted">Specification</dt>
                <dd class="max-w-[60%] text-right font-semibold">{{ buyerView.spec }}</dd>
              </div>
              <div class="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <dt class="text-muted">Note</dt>
                <dd class="max-w-[60%] text-right font-semibold">{{ buyerView.note || '—' }}</dd>
              </div>
              <div v-if="buyerView.sentAt" class="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <dt class="text-muted">Sent</dt>
                <dd class="font-semibold">{{ buyerView.sentAt.slice(0, 10) }} · {{ timeAgo(buyerView.sentAt) }}</dd>
              </div>
              <div class="flex items-baseline justify-between gap-3 pt-1">
                <dt class="label-caps text-[10px]">Final buyer price</dt>
                <dd class="text-base font-bold text-brand">{{ formatKes(buyerView.total) }}</dd>
              </div>
            </dl>
            <InsetSurface class="mt-4 p-3 text-[11px] text-ink-2">
              No shop identity or cost breakdown is shown to the buyer — they see
              price and timeline only.
            </InsetSurface>
          </RaisedSurface>

          <RaisedSurface v-if="shareUrl" class="p-5">
            <p class="label-caps mb-2">Share this Job Ticket quote</p>
            <p class="text-xs text-ink-2">
              The link opens {{ quote.managed_job?.reference || 'this ticket' }} — the
              same ticket for quote, payment, artwork, production and delivery.
            </p>
            <InsetSurface class="mt-3 truncate p-3 text-[11px] tabular-nums text-ink-2">
              {{ shareUrl }}
            </InsetSurface>
            <div class="mt-3 flex flex-wrap gap-2">
              <BaseButton size="sm" variant="brand" @click="shareOnWhatsApp">
                Share on WhatsApp
              </BaseButton>
              <BaseButton size="sm" variant="ghost" @click="copyShareLink">Copy link</BaseButton>
            </div>
            <p class="mt-2 text-[11px] text-muted">
              Share only with the buyer — they see price and timeline only, no shop
              or cost details.
            </p>
          </RaisedSurface>

          <RaisedSurface class="p-5">
            <p class="label-caps mb-2">Payment — next stage after acceptance</p>
            <p class="text-xs text-ink-2">
              Not started. The M-Pesa prompt opens only after the buyer accepts this
              quote<template v-if="sentTotal"> — outstanding amount will be
              <span class="font-bold">{{ formatKes(sentTotal) }}</span></template>.
            </p>
          </RaisedSurface>
        </div>

        <div class="space-y-4">
          <RaisedSurface class="p-5">
            <div class="flex items-center gap-2">
              <span class="flex h-8 w-8 items-center justify-center rounded-full bg-success text-sm font-bold text-white">✓</span>
              <div>
                <p class="text-sm font-bold">Quote sent — waiting for {{ quote.client_name || quote.customer_name }}</p>
                <p v-if="sentAt" class="text-xs text-muted">Sent {{ timeAgo(sentAt) }}</p>
              </div>
            </div>
            <p class="mt-3 text-xs text-ink-2">
              The buyer is reviewing
              <template v-if="sentTotal"> {{ formatKes(sentTotal)}}</template>. Acceptance,
              payment prompt and artwork approval all continue on this same ticket.
            </p>
            <BaseButton class="mt-4" size="sm" to="/manager/jobs?f=awaiting_buyer" variant="dark">
              Awaiting-buyer queue
            </BaseButton>
          </RaisedSurface>
        </div>
      </div>

      <!-- ============ UNSENT: pricing workspace (screen 11) ============ -->
      <div v-else class="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div class="space-y-4">
          <TicketActionPanel v-if="ticketCurrent" :ticket="ticketCurrent" />

          <RaisedSurface class="p-5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="label-caps mb-0">Pricing workspace — Quote stage</p>
              <BaseBadge tone="ink">MANAGER ONLY</BaseBadge>
            </div>
            <p class="mt-2 text-xs text-muted">
              Internal shop pricing and markup stay on this manager view. The buyer
              sees only the final price.
            </p>

            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <InsetSurface class="p-4">
                <p class="label-caps text-[10px]">Quantity</p>
                <p class="mt-1 text-lg font-bold tabular-nums">{{ quantity ?? '—' }}</p>
                <p class="mt-0.5 text-[10px] text-muted">From the buyer request</p>
              </InsetSurface>
              <InsetSurface class="p-4">
                <p class="label-caps text-[10px]">Markup %</p>
                <div class="mt-1 flex items-center gap-2">
                  <BaseInput v-model.number="markupPercent" type="number" :min="0" :max="100" class="flex-1" />
                  <span class="text-[10px] font-bold text-brand">updates price</span>
                </div>
                <p class="mt-0.5 text-[10px] text-muted">
                  You earn {{ markupAmount != null ? formatKes(markupAmount) : '—' }}
                </p>
              </InsetSurface>
            </div>

            <p class="label-caps mt-5 mb-2 text-[10px]">Printer — shop rate cards</p>
            <BaseEmptyState
              v-if="!options.length"
              title="No matches yet"
              message="No active printer can price this spec yet."
              compact
            />
            <ul v-else class="space-y-2">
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
                      <span class="flex items-center gap-2">
                        <BaseBadge v-if="option.recommended" tone="brand">Recommended</BaseBadge>
                        <span
                          v-if="option.priceAvailable && option.productionCost != null"
                          class="text-xs font-bold tabular-nums"
                        >{{ formatKes(option.productionCost) }}</span>
                      </span>
                    </span>
                    <span class="mt-1 block text-xs text-muted">
                      {{ option.shopLocation || 'Nairobi' }}
                      <template v-if="option.turnaroundLabel"> · {{ option.turnaroundLabel }}</template>
                      <template v-if="!option.eligible"> · {{ option.ineligibleReason }}</template>
                    </span>
                  </span>
                </button>
              </li>
            </ul>

            <div class="mt-4">
              <BaseTextarea
                v-model="note"
                label="Note to buyer"
                placeholder="e.g. Matt lamination included in this quote."
                :rows="2"
              />
            </div>
          </RaisedSurface>
        </div>

        <div class="space-y-4">
          <RaisedSurface class="p-5">
            <div class="flex items-center justify-between">
              <p class="label-caps mb-0">Production breakdown</p>
              <BaseBadge tone="brand">Real shop rate cards</BaseBadge>
            </div>

            <div v-if="loadingPreview" class="mt-4"><BaseSkeleton :lines="4" /></div>
            <template v-else-if="financials">
              <dl class="mt-4 space-y-2.5 text-xs">
                <div class="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                  <dt class="text-ink-2">Shop production</dt>
                  <dd class="font-bold tabular-nums">{{ formatKes(financials.shop_total) }}</dd>
                </div>
                <div class="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                  <dt class="text-ink-2">You earn — markup ({{ markupPercent }}%)</dt>
                  <dd class="font-bold tabular-nums">{{ formatKes(financials.manager_markup) }}</dd>
                </div>
                <div class="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                  <dt class="text-ink-2">Printy fee</dt>
                  <dd class="font-bold tabular-nums">{{ formatKes(financials.printy_fee) }}</dd>
                </div>
                <div class="flex items-baseline justify-between gap-3 pt-1">
                  <dt class="label-caps text-[10px]">Client pays — final buyer price</dt>
                  <dd class="text-base font-bold text-brand">{{ formatKes(financials.client_total) }}</dd>
                </div>
              </dl>
              <PriceBreakdown :financials="financials" reveal-internal class="mt-4" />
            </template>
            <p v-else class="mt-4 text-xs text-muted">
              Select a shop with a price to see the itemised split.
            </p>

            <InsetSurface class="mt-4 p-3 text-[11px] text-ink-2">
              The price is re-checked with the shop as you send — what you see here is
              what the buyer gets. The split locks when the quote is sent.
            </InsetSurface>

            <BaseButton
              class="mt-4"
              variant="brand"
              block
              :loading="sending"
              :disabled="!selectedShopId || !financials"
              @click="prepareAndSend"
            >
              Prepare and send quote<template v-if="financials"> · {{ formatKes(financials.client_total) }}</template>
            </BaseButton>
          </RaisedSurface>
        </div>
      </div>
    </template>
  </div>
</template>
