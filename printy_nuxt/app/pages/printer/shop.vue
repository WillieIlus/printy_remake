<script setup lang="ts">
import { onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import DashboardSummary from '~/components/shared/DashboardSummary.vue'
import CreateShopForm from '~/components/shared/CreateShopForm.vue'
import { readPendingPrinterApplicant, clearPendingPrinterApplicant } from '~/utils/printerApplicant'

definePageMeta({ layout: 'app', role: 'printer' })

const loading = ref(true)
const error = ref<string | null>(null)
const shop = ref<{ id: number; name: string; slug: string } | null>(null)
const counters = ref<{
  new_quote_requests: number
  pending_responses_count: number
  responded_requests_count: number
  accepted_quotes_count: number
  stale_requests_count: number
} | null>(null)
const setup = ref<{
  is_confirmed?: boolean
  next_step?: string
  missing_steps?: string[]
} | null>(null)

const pendingName = ref('')
const needsShop = ref(false)

function onShopCreated(created: { name: string; slug: string; id: number }) {
  clearPendingPrinterApplicant()
  shop.value = created
  needsShop.value = false
  void load()
}

async function load() {
  loading.value = true
  error.value = null
  try {
    const api = useApi()
    // Ask first whether the account has a shop at all. Calling shop-home without
    // one returns 403 by design, which is not an error for a printer applicant.
    const probe = await api.get<{ has_shop?: boolean }>('/setup-status/', { silent: true })
    if (probe.has_shop === false) {
      needsShop.value = true
      shop.value = null
      pendingName.value = readPendingPrinterApplicant()?.shopName ?? ''
      return
    }
    needsShop.value = false
    const home = await api.get<{ shop: typeof shop.value } & Record<string, number>>('/dashboard/shop-home/')
    shop.value = home.shop ?? null
    counters.value = {
      new_quote_requests: Number(home.new_quote_requests ?? 0),
      pending_responses_count: Number(home.pending_responses_count ?? 0),
      responded_requests_count: Number(home.responded_requests_count ?? 0),
      accepted_quotes_count: Number(home.accepted_quotes_count ?? 0),
      stale_requests_count: Number(home.stale_requests_count ?? 0),
    }
    if (shop.value?.slug) {
      try {
        setup.value = await api.get(`/shops/${encodeURIComponent(shop.value.slug)}/setup-status/`)
      } catch {
        // Setup status is optional; the dashboard still renders.
      }
    }
  } catch (err) {
    error.value = (err as Error).message ?? 'Could not load your shop.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">My shop</h1>
    <p class="mt-1.5 text-sm text-muted">
      Your rate card and capability profile decide which jobs the matcher offers
      you. Rate-card onboarding is completed on the API.
    </p>

    <BaseSkeleton v-if="loading" class="mt-6" :lines="5" />
    <BaseErrorState v-else-if="error" class="mt-6" :message="error" @retry="load" />
    <RaisedSurface v-else-if="needsShop" class="mt-6 p-5">
      <p class="mini-label">Printer application</p>
      <p class="mt-1 font-bold text-ink">Create your print shop</p>
      <p class="mt-2 text-sm leading-6 text-ink-2">
        Your shop stays private until Printy approves it. Once it exists, your
        account works as a printer.
      </p>
      <div class="mt-4">
        <CreateShopForm :initial-name="pendingName" @created="onShopCreated" />
      </div>
    </RaisedSurface>
    <BaseEmptyState
      v-else-if="!shop"
      class="mt-6"
      title="No shop profile yet"
      message="Complete shop registration to publish a rate card."
    />

    <template v-else>
      <div class="mt-6">
        <DashboardSummary
          :items="[
            { label: 'Quote requests', value: counters?.new_quote_requests ?? 0 },
            { label: 'Awaiting your response', value: counters?.pending_responses_count ?? 0, tone: 'warning' },
            { label: 'Responded', value: counters?.responded_requests_count ?? 0 },
            { label: 'Accepted quotes', value: counters?.accepted_quotes_count ?? 0, tone: 'success' },
          ]"
        />
      </div>

      <div class="mt-6 grid gap-4 lg:grid-cols-2">
        <RaisedSurface class="p-5">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="text-base font-bold">{{ shop.name }}</h2>
              <p class="text-xs text-muted">{{ shop.slug }}</p>
            </div>
            <BaseBadge :tone="setup?.is_confirmed ? 'success' : 'warning'">
              {{ setup?.is_confirmed ? 'Rate card confirmed' : 'Rate card in progress' }}
            </BaseBadge>
          </div>
          <p v-if="setup?.next_step" class="mt-3 text-xs text-ink-2">
            Next step: <span class="font-semibold">{{ setup.next_step }}</span>
          </p>
          <ul v-if="setup?.missing_steps?.length" class="mt-2 space-y-1 text-xs text-muted">
            <li v-for="step in setup.missing_steps" :key="step">• {{ step }}</li>
          </ul>
        </RaisedSurface>

        <InsetSurface class="p-5 text-xs text-ink-2">
          <p class="text-sm font-bold text-ink">Rules your shop works under</p>
          <ul class="mt-2 space-y-2">
            <li>• Buyers never see your shop's identity, raw prices or rate card.</li>
            <li>• Your payout is fixed at quote acceptance and released only after the buyer confirms receipt.</li>
            <li>• You cannot message buyers directly — conversations run through the manager.</li>
            <li>• You cannot self-authorise dispatch or approve your own quality check.</li>
          </ul>
          <BaseButton class="mt-4" variant="brand" to="/printer/jobs">View assigned jobs</BaseButton>
        </InsetSurface>
      </div>
    </template>
  </div>
</template>
