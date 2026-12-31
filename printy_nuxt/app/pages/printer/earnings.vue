<script setup lang="ts">
import { onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import DashboardSummary from '~/components/shared/DashboardSummary.vue'
import { formatKes } from '~/utils/format'

definePageMeta({ layout: 'app', role: 'printer' })

const loading = ref(true)
const error = ref<string | null>(null)
const notice = ref('')
const summary = ref<{ released_total: string; awaiting_total: string; payout_count: number } | null>(null)
const payouts = ref<Array<{ id: number; job_reference: string; amount: string; currency: string; status: string; released_at: string | null; waiting_detail?: string }>>([])

onMounted(async () => {
  try {
    const api = useApi()
    const data = await api.get<{ count: number; results: typeof payouts.value; summary: typeof summary.value; account_notice?: string }>(
      '/payouts/mine/',
    )
    payouts.value = data.results ?? []
    summary.value = data.summary ?? null
    notice.value = data.account_notice ?? ''
  } catch (err) {
    error.value = (err as Error).message ?? 'Could not load payouts.'
  } finally {
    loading.value = false
  }
})

function money(value: string | number | undefined): number {
  return Number(value ?? 0)
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Earnings</h1>
    <p class="mt-1.5 text-sm text-muted">
      Your shop payout is fixed at quote acceptance. Escrow is released only
      after the buyer confirms receipt.
    </p>

    <div class="mt-6">
      <BaseSkeleton v-if="loading" :lines="3" />
      <BaseErrorState v-else-if="error" :message="error" />
      <DashboardSummary
        v-else
        :items="[
          { label: 'Released', value: formatKes(money(summary?.released_total)), tone: 'success' },
          { label: 'Held in escrow', value: formatKes(money(summary?.awaiting_total)), tone: 'warning' },
          { label: 'Payouts', value: summary?.payout_count ?? payouts.length },
        ]"
      />
      <p v-if="notice" class="mt-3 text-xs text-muted">{{ notice }}</p>
    </div>

    <RaisedSurface class="mt-4 p-4 sm:p-5">
      <BaseEmptyState v-if="!payouts.length" title="No payouts yet" message="Payouts appear after a job completes." compact />
      <ul v-else class="divide-y divide-line">
        <li v-for="payout in payouts" :key="payout.id" class="flex items-center justify-between py-3">
          <div>
            <p class="text-sm font-bold">{{ payout.job_reference }}</p>
            <p class="text-xs text-muted">{{ payout.status }}<template v-if="payout.waiting_detail"> · {{ payout.waiting_detail }}</template></p>
          </div>
          <p class="text-sm font-bold">{{ formatKes(money(payout.amount)) }}</p>
        </li>
      </ul>
    </RaisedSurface>
  </div>
</template>
