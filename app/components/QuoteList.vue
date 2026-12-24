<script setup lang="ts">
const props = defineProps<{ role: 'buyer' | 'manager'; limit?: number; client?: string }>()
const { data, error, loading, reload } = useResource(() => api(props.role === 'buyer' ? 'dashboard/client/quotes/' : 'dashboard/partner/quotes/'))
// The server shows a manager only the first name until the client has paid, so "Amina" and "Amina Otieno" are the same client.
function isClient(name?: string) {
  const [a, b] = [name, props.client].map(n => String(n || '').trim().toLowerCase()) as [string, string]
  return a === b || a.startsWith(`${b} `) || (!!a && b.startsWith(`${a} `))
}
const rows = computed(() => asList(data.value).filter(q => !props.client || isClient(q.customer_name)).slice(0, props.limit || 500).map(q => ({
  id: q.id,
  to: `/${props.role}/quotes/${q.id}`,
  title: `${q.code || q.reference} · ${words(q.product || q.request_snapshot?.product_type) || 'Print request'}`,
  meta: [props.role === 'manager' ? q.customer_name : q.assigned_manager?.display_name || q.assigned_manager_name, q.next_step?.next_action?.label].filter(Boolean).join(' · '),
  amount: q.client_total || q.latest_response?.total ? money(q.client_total || q.latest_response?.total) : undefined,
  ...quoteStatus(q),
  flag: q.needs_attention || q.next_step?.is_mine,
})))
const { query, stage, stages, shown } = useListFilter(rows)
</script>
<template>
  <DataState :loading="loading" :error="error" :empty="!rows.length" :empty-text="role === 'buyer' ? 'You have no quote requests yet.' : client ? `No quote requests from ${client}.` : 'No quote requests are assigned to you.'" @retry="reload">
    <ListFilter v-if="!limit && rows.length > 1" v-model:query="query" v-model:stage="stage" :stages="stages" />
    <RecordList :rows="shown" />
    <p v-if="!shown.length" class="px-5 py-8 text-center text-sm text-muted">Nothing matches. Clear the search to see everything.</p>
  </DataState>
</template>
