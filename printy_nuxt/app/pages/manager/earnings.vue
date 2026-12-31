<script setup lang="ts">
import { onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import DashboardSummary from '~/components/shared/DashboardSummary.vue'
import { formatKes } from '~/utils/format'

definePageMeta({ layout: 'app', role: 'manager' })

const loading = ref(true)
const error = ref<string | null>(null)
const range = ref('30d')
const summary = ref<{
  range: string
  currency: string
  totals: { job_count: number; earnings_released: string; earnings_held_in_escrow: string; fees_paid: string }
  by_source: Record<string, { job_count: number; earnings_released: string; earnings_held_in_escrow: string; fees_paid: string }>
} | null>(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    const api = useApi()
    summary.value = await api.get('/manager-money/summary/', { query: { range: range.value } })
  } catch (err) {
    error.value = (err as Error).message ?? 'Could not load earnings.'
  } finally {
    loading.value = false
  }
}

onMounted(load)

function money(value: string | number | undefined): number {
  return Number(value ?? 0)
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Earnings</h1>
    <p class="mt-1.5 text-sm text-muted">
      Your manager payout comes from the frozen quote split. Payouts are released
      only after the buyer confirms receipt.
    </p>

    <div class="mt-6">
      <BaseSkeleton v-if="loading" :lines="3" />
      <BaseErrorState v-else-if="error" :message="error" />
      <DashboardSummary
        v-else-if="summary"
        :items="[
          { label: 'Released earnings', value: formatKes(money(summary.totals.earnings_released)), tone: 'success' },
          { label: 'Held in escrow', value: formatKes(money(summary.totals.earnings_held_in_escrow)), tone: 'warning' },
          { label: 'Fees paid', value: formatKes(money(summary.totals.fees_paid)) },
          { label: 'Jobs', value: summary.totals.job_count },
        ]"
      />
    </div>

    <RaisedSurface class="mt-4 p-5 text-sm text-ink-2">
      <p class="font-bold text-ink">How the split works</p>
      <p class="mt-2">
        shop payout + manager payout + Printy fee = client total. The fee is the
        residual and rounding happens once, at acceptance, so the three parts
        always sum to what the client paid.
      </p>
    </RaisedSurface>
  </div>
</template>
