<script setup lang="ts">
const props = defineProps<{ role: 'buyer' | 'manager' | 'printer'; limit?: number }>()
const PATHS = { buyer: 'dashboard/client/tracked-jobs/', manager: 'dashboard/partner/jobs/', printer: 'shop/assignments/' }
const { data, error, loading, reload } = useResource(() => api(PATHS[props.role]))
const rows = computed(() => asList(data.value).slice(0, props.limit || 500).map(j => {
  if (props.role === 'buyer') return { id: j.id, to: `/buyer/jobs/${j.id}`, title: `${j.job_code} · ${j.title}`, meta: j.due_at ? `Due ${dateTime(j.due_at)}` : j.stage_note, status: j.current_stage_key, label: j.current_stage, flag: j.can_confirm_completion || j.artwork_required }
  if (props.role === 'printer') return { id: j.id, to: `/printer/jobs/${j.managed_job}`, title: `${j.quote_request_reference || j.managed_reference} · ${productName(j.canonical?.spec_summary?.product_type) || 'Print job'}`, meta: [j.canonical?.quantity && `${j.canonical.quantity} units`, j.production_stage_label].filter(Boolean).join(' · '), amount: money(j.payout_amount), status: j.status, flag: j.needs_attention }
  return { id: j.id, to: `/manager/jobs/${j.id}`, title: `${j.code || j.reference} · ${words(j.product_label)}`, meta: [j.client_name, j.next_step?.next_action?.label].filter(Boolean).join(' · '), status: j.status, flag: j.next_step?.is_mine }
}))
</script>
<template>
  <DataState :loading="loading" :error="error" :empty="!rows.length" empty-text="No jobs yet. A job starts once a quote has been paid." @retry="reload">
    <RecordList :rows="rows" />
  </DataState>
</template>
