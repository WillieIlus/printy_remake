<script setup lang="ts">
const { data, error, loading, reload } = useResource(() => api('admin/disputes/'))
const reasons = reactive<Record<number, string>>({})
const { busy, run } = useAction()
const jobId = (d: any) => d.job_id ?? d.id
async function resolve(d: any, resolution: 'release' | 'dismiss' | 'refund') {
  if (await run(() => api(`admin/disputes/${jobId(d)}/resolve/`, { method: 'POST', body: { resolution, reason: reasons[jobId(d)] || '' } }), 'Dispute resolved.')) reload()
}
</script>
<template>
  <AppShell>
    <PageHeader title="Disputes" subtitle="Jobs where payment is held until an administrator decides." />
    <DataState :loading="loading" :error="error" :empty="!asList(data).length" empty-text="No open disputes." @retry="reload">
      <ul class="space-y-3">
        <li v-for="d in asList(data)" :key="jobId(d)" class="app-surface p-5">
          <NuxtLink :to="`/admin/jobs/${jobId(d)}`" class="font-semibold text-ink underline">{{ d.code || `Job ${jobId(d)}` }}</NuxtLink>
          <p class="mt-1 text-sm text-muted">{{ d.reason }}</p>
          <div class="mt-3 flex flex-wrap gap-2">
            <input v-model="reasons[jobId(d)]" class="field max-w-xs" aria-label="Resolution reason" placeholder="Reason">
            <button type="button" class="btn btn-primary" :disabled="busy || !reasons[jobId(d)]" @click="resolve(d, 'release')">Release payment</button>
            <button type="button" class="btn btn-danger" :disabled="busy || !reasons[jobId(d)]" @click="resolve(d, 'refund')">Refund</button>
            <button type="button" class="btn btn-quiet" :disabled="busy" @click="resolve(d, 'dismiss')">Dismiss</button>
          </div>
        </li>
      </ul>
    </DataState>
  </AppShell>
</template>
