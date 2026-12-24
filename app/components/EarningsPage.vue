<script setup lang="ts">
const props = defineProps<{ role: 'manager' | 'printer' }>()
const summary = useResource(() => (props.role === 'manager' ? api('manager-money/summary/') : Promise.resolve(null)))
const payouts = useResource(() => api('payouts/mine/'))
</script>
<template>
  <div>
    <PageHeader title="Earnings" subtitle="Amounts recorded by Printy. Money is held until the client confirms delivery." />
    <StatCards v-if="summary.data.value" class="mb-5" :stats="[
      { label: 'Jobs (30 days)', value: summary.data.value.totals.job_count, to: '/manager/jobs' },
      { label: 'Released', value: money(summary.data.value.totals.earnings_released), to: '#payouts' },
      { label: 'Held until delivery', value: money(summary.data.value.totals.earnings_held_in_escrow), to: '/manager/jobs' },
      { label: 'Fees paid', value: money(summary.data.value.totals.fees_paid), to: '/manager/jobs' },
    ]" />
    <section id="payouts" class="app-surface scroll-mt-24 overflow-hidden">
      <h2 class="px-5 pt-5 font-bold text-ink">Payouts</h2>
      <DataState :loading="payouts.loading.value" :error="payouts.error.value" :empty="!asList(payouts.data.value).length" empty-text="No payouts yet." @retry="payouts.reload">
        <RecordList :rows="asList(payouts.data.value).map(p => ({ id: p.id, to: p.job_id ? `/${role}/jobs/${p.job_id}` : undefined, title: p.job_reference || p.managed_job_reference || p.reference || `Payout ${p.id}`, meta: dateTime(p.released_at || p.created_at), amount: money(p.amount), status: p.status }))" />
      </DataState>
    </section>
  </div>
</template>
