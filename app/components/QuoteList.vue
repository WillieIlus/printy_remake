<script setup lang="ts">
const props = defineProps<{ role: 'buyer' | 'manager'; limit?: number }>()
const { data, error, loading, reload } = useResource(() => api(props.role === 'buyer' ? 'dashboard/client/quotes/' : 'dashboard/partner/quotes/'))
const rows = computed(() => asList(data.value).slice(0, props.limit || 500).map(q => ({
  id: q.id,
  to: `/${props.role}/quotes/${q.id}`,
  title: `${q.code || q.reference} · ${words(q.product || q.request_snapshot?.product_type) || 'Print request'}`,
  meta: [props.role === 'manager' ? q.customer_name : q.assigned_manager?.display_name || q.assigned_manager_name, q.next_step?.next_action?.label].filter(Boolean).join(' · '),
  amount: q.client_total || q.latest_response?.total ? money(q.client_total || q.latest_response?.total) : undefined,
  status: q.status,
  label: q.status_label,
  flag: q.needs_attention || q.next_step?.is_mine,
})))
</script>
<template>
  <DataState :loading="loading" :error="error" :empty="!rows.length" :empty-text="role === 'buyer' ? 'You have no quote requests yet.' : 'No quote requests are assigned to you.'" @retry="reload">
    <RecordList :rows="rows" />
  </DataState>
</template>
