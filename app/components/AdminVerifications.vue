<script setup lang="ts">
const props = defineProps<{ kind: 'managers' | 'printers' }>()
const { data, error, loading, reload } = useResource(() => api(`admin/verifications/${props.kind}/`))
const reasons = reactive<Record<number, string>>({})
const { busy, run } = useAction()
const keyOf = (item: any) => (props.kind === 'managers' ? item.user_id : item.id)
async function decide(item: any, decision: 'approve' | 'reject') {
  const key = keyOf(item)
  if (await run(() => api(`admin/verifications/${props.kind}/${key}/decision/`, { method: 'POST', body: { decision, reason: reasons[key] || '' } }), decision === 'approve' ? 'Approved.' : 'Rejected.')) reload()
}
</script>
<template>
  <div>
    <PageHeader :title="kind === 'managers' ? 'Managers' : 'Printers'" subtitle="Approve accounts before they handle client work." />
    <DataState :loading="loading" :error="error" :empty="!asList(data).length" empty-text="No applications." @retry="reload">
      <ul class="space-y-3">
        <li v-for="item in asList(data)" :key="keyOf(item)" class="app-surface p-5">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div><NuxtLink :to="kind === 'managers' ? `/admin/users/${item.user_id}` : `/admin/printers/${item.id}`" class="font-semibold text-ink underline">{{ item.name }}</NuxtLink><p class="text-xs text-muted">{{ [item.email || item.owner_email, item.phone, item.city].filter(Boolean).join(' · ') }}</p></div>
            <StatusBadge :status="item.status" />
          </div>
          <p v-if="item.next_step" class="mt-2 text-xs text-muted">Setup outstanding: {{ item.next_step.title }}</p>
          <div class="mt-3 flex flex-wrap gap-2">
            <input v-model="reasons[keyOf(item)]" class="field max-w-xs" aria-label="Reason" placeholder="Reason (required to reject)">
            <button v-if="item.status !== 'verified' && item.status !== 'approved'" type="button" class="btn btn-primary" :disabled="busy" @click="decide(item, 'approve')">Approve</button>
            <button type="button" class="btn btn-danger" :disabled="busy || !reasons[keyOf(item)]" @click="decide(item, 'reject')">Reject</button>
          </div>
        </li>
      </ul>
    </DataState>
  </div>
</template>
