<script setup lang="ts">
const id = Number(useRoute().params.id)
const card = useResource(async () => (await api(`managed-jobs/${id}/card/`)).jobs?.[0])
const list = useResource(async () => asList(await api('dashboard/partner/jobs/')).find(j => j.id === id))
const files = useResource(() => api(`managed-jobs/${id}/files/`))
const shops = useResource(async () => asList(await api('dashboard/partner/production-shops/')))
const job = computed<any>(() => card.data.value)
const row = computed<any>(() => list.data.value)
const next = computed<any>(() => job.value?.next_action)
// Newest first, without the bookkeeping behind an undone or repeated step.
const history = computed<any[]>(() => (job.value?.thread || []).filter((e: any) => !['Stage correction recorded', 'Action recorded'].includes(e.title)).reverse())
const { busy, run } = useAction()
const shopId = ref<number | null>(null)
const note = ref('')
const reload = () => Promise.all([card.reload(), list.reload(), files.reload()])
// Approving or sending back the finished work is one decision, so it has its own form.
const checking = computed(() => next.value?.code === 'pass_qc' && next.value.actor === 'manager' && job.value?.problem?.kind !== 'production')
const needsShop = computed(() => ['dispatch_job', 'reassign_job'].includes(next.value?.code))
// Preselect the shop the job was priced on, when the server names one.
watch([shops.data, row], ([list, job]) => { if (list && job) shopId.value ??= job.assigned_shop_id ?? list[0]?.id ?? null })

async function act() {
  const body: Record<string, any> = { code: next.value.code, note: note.value }
  if (needsShop.value) body.shop_id = shopId.value
  if (await run(() => api(`managed-jobs/${id}/actions/next/`, { method: 'POST', body }), 'Done.')) { note.value = ''; reload() }
}
async function artwork(action: 'manager_approve' | 'manager_request_changes') {
  if (await run(() => api(`managed-jobs/${id}/artwork/workflow/`, { method: 'POST', body: { action, note: note.value } }), 'Artwork decision saved.')) reload()
}
async function upload(file: File) {
  const form = new FormData()
  form.append('file', file)
  if (await run(() => api(`managed-jobs/${id}/files/artwork/`, { method: 'POST', body: form }), 'Artwork uploaded.')) reload()
}
// Sending the parcel off needs a code, so it has its own form instead of the plain next-step button.
const sentCode = computed(() => job.value?.delivery?.handover_code || '')
const badge = computed(() => jobStage({ ticket: job.value?.ticket, handover_code: sentCode.value, current_stage_key: row.value?.status || job.value?.stage?.key }))
const canDispatch = computed(() => !sentCode.value && (row.value?.status === 'ready' || ['coordinate_delivery', 'mark_dispatched'].includes(next.value?.code)))
async function dispatch(handover_code: string) {
  if (await run(() => api(`managed-jobs/${id}/delivery/mark-delivered/`, { method: 'POST', body: { handover_code } }), 'Marked dispatched. Send the code with the parcel.')) reload()
}
useJobNews(id, reload)
</script>
<template>
  <AppShell>
    <DataState :loading="card.loading.value" :error="card.error.value" @retry="reload">
      <template v-if="job">
        <PageHeader back="/manager/jobs" :kicker="job.code" :title="row ? `${words(row.product_label)} for ${row.client_name}` : 'Managed job'" :subtitle="job.owner?.label"><StatusBadge v-bind="badge" /></PageHeader>
        <section class="app-surface p-5"><StageList :stages="job.ticket?.stages || job.workflow?.stages || []" /></section>
        <div class="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
          <div class="space-y-5">
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Next step</h2>
              <p v-if="!job.problem && !checking" class="mt-1 text-sm text-muted">{{ next?.label }}</p>
              <form v-if="next && next.code !== 'none' && next.actor === 'manager' && !['upload_artwork', 'pass_qc'].includes(next.code) && !canDispatch" class="mt-3 space-y-3" @submit.prevent="act">
                <div v-if="needsShop">
                  <label class="label" for="shop">Production shop</label>
                  <select id="shop" v-model="shopId" class="field" required><option v-for="s in shops.data.value || []" :key="s.id" :value="s.id">{{ s.name }} · {{ s.city }}</option></select>
                </div>
                <input v-model="note" class="field" aria-label="Note" placeholder="Note (optional)">
                <button class="btn btn-primary" :disabled="busy">{{ next.label }}</button>
              </form>
              <FileInput v-if="next?.code === 'upload_artwork' || row?.artwork_missing" class="mt-3" :busy="busy" @file="upload" />
              <div v-if="row?.artwork_uploaded && !row?.artwork_approved" class="mt-3 flex flex-wrap gap-2">
                <button type="button" class="btn btn-secondary" :disabled="busy" @click="artwork('manager_approve')">Approve artwork</button>
                <button type="button" class="btn btn-quiet" :disabled="busy" @click="artwork('manager_request_changes')">Request artwork changes</button>
              </div>
              <HandoverCode v-if="sentCode" class="mt-3" :code="sentCode" :received="['completed', 'closed'].includes(row?.status)" />
              <HandoverForm v-else-if="canDispatch" class="mt-3" :busy="busy" @dispatch="dispatch" />
              <QualityCheck v-if="checking" class="mt-3" :job-id="id" :sent-back="job.problem?.note" @done="reload" />
              <JobProblem v-else class="mt-4" :job-id="id" role="manager" :problem="job.problem" :status="row?.status" @done="reload" />
            </section>
            <JobMessages :job-id="id" role="manager" :names="{ client: row?.client_name, printer: row?.assigned_shop_name }" />
          </div>
          <aside class="space-y-5">
            <DisputeForm :job-id="id" :disputed="row?.status === 'disputed'" @opened="reload" />
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Files</h2>
              <ul class="mt-2 space-y-1 text-sm"><li v-for="f in asList(files.data.value)" :key="f.id"><a :href="fileUrl(f.download_url)" class="text-action underline">{{ f.original_filename }}</a></li></ul>
              <p v-if="!asList(files.data.value).length" class="mt-2 text-sm text-muted">No files yet.</p>
            </section>
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">History</h2>
              <ol class="mt-3 space-y-2 text-sm"><li v-for="e in history" :key="e.id"><b class="text-ink">{{ e.title }}</b><span class="block text-xs text-muted">{{ e.actor?.name }} · {{ dateTime(e.at) }}</span></li></ol>
            </section>
          </aside>
        </div>
      </template>
    </DataState>
  </AppShell>
</template>
