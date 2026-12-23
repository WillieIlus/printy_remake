<script setup lang="ts">
const id = Number(useRoute().params.id)
const tracked = useResource(async () => (await api(`dashboard/client/tracked-jobs/${id}/`)).job)
const files = useResource(() => api(`managed-jobs/${id}/files/`))
const job = computed<any>(() => tracked.data.value)
const code = ref('')
watch(job, j => { if (j?.handover_code && !code.value) code.value = j.handover_code })
const { busy, run } = useAction()
async function confirm() {
  if (await run(() => api(`managed-jobs/${id}/actions/next/`, { method: 'POST', body: { code: 'confirm_delivery', handover_code: code.value } }), 'Delivery confirmed. Thank you.')) tracked.reload()
}
async function upload(file: File) {
  const form = new FormData()
  form.append('file', file)
  if (await run(() => api(`managed-jobs/${id}/files/artwork/`, { method: 'POST', body: form }), 'Artwork uploaded.')) { tracked.reload(); files.reload() }
}
</script>
<template>
  <AppShell>
    <DataState :loading="tracked.loading.value" :error="tracked.error.value" @retry="tracked.reload">
      <template v-if="job">
        <PageHeader back="/buyer/jobs" :kicker="job.job_code" :title="job.title" :subtitle="job.stage_note"><StatusBadge :status="job.current_stage_key" :label="job.current_stage" /></PageHeader>
        <section class="app-surface p-5"><StageList :stages="job.stages" /><p v-if="job.due_at" class="mt-4 text-xs text-muted">Expected by {{ dateTime(job.due_at) }}<span v-if="job.is_late" class="text-danger"> · running late</span></p></section>
        <div class="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
          <JobMessages :job-id="id" />
          <div class="space-y-5" :class="{ 'order-first lg:order-none': job.can_confirm_completion }">
            <section v-if="job.can_confirm_completion" class="app-surface p-5">
              <h2 class="font-bold text-ink">Confirm you received it</h2>
              <p class="mt-1 text-sm text-muted">Only confirm once the order is in your hands. This releases the payment.</p>
              <form class="mt-3 space-y-3" @submit.prevent="confirm">
                <div><label class="label" for="handover">Handover code</label><input id="handover" v-model="code" class="field" required></div>
                <button class="btn btn-primary w-full" :disabled="busy">I received it</button>
              </form>
            </section>
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Artwork and files</h2>
              <p v-if="job.artwork_status_label" class="mt-1 text-sm text-muted">{{ job.artwork_status_label }}</p>
              <ul class="mt-2 space-y-1 text-sm"><li v-for="f in asList(files.data.value)" :key="f.id"><a :href="localUrl(f.download_url)" class="text-action underline">{{ f.original_filename }}</a> <span class="text-xs text-muted">v{{ f.version }}</span></li></ul>
              <FileInput v-if="job.artwork_required || job.artwork_missing" class="mt-3" :busy="busy" @file="upload" />
            </section>
            <DisputeForm :job-id="id" :disputed="job.dispute_open" @opened="tracked.reload" />
          </div>
        </div>
      </template>
    </DataState>
  </AppShell>
</template>
