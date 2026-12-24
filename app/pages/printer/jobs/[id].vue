<script setup lang="ts">
const id = Number(useRoute().params.id)
// A job can be reassigned; the newest assignment for this shop is the live one.
const assignment = useResource(async () => asList(await api('shop/assignments/')).filter(a => a.managed_job === id).sort((a, b) => b.id - a.id)[0] || null)
const files = useResource(() => api(`managed-jobs/${id}/files/`))
// The job card carries the handover code once the parcel is on its way.
const card = useResource(async () => (await api(`managed-jobs/${id}/card/`)).jobs?.[0])
const a = computed<any>(() => assignment.data.value)
const allowed = computed<string[]>(() => a.value?.next_allowed_actions || [])
const note = ref('')
const { busy, run } = useAction()
async function act(path: 'accept' | 'reject' | 'advance' | 'undo' | 'report-issue', message: string) {
  const body = path === 'advance' ? { expected_stage: '' } : { note: note.value }
  if (await run(() => api(`job-assignments/${a.value.id}/${path}/`, { method: 'POST', body }), message)) { note.value = ''; reload() }
}
const reload = () => Promise.all([assignment.reload(), card.reload()])
async function dispatch(handover_code: string) {
  if (await run(() => api(`managed-jobs/${id}/delivery/mark-delivered/`, { method: 'POST', body: { handover_code } }), 'Marked dispatched. Send the code with the parcel.')) reload()
}
// The same stages as the client and the manager see. The shop's own steps only fill in when the card is missing.
const stages = computed<any[]>(() => card.data.value?.ticket?.stages?.length ? card.data.value.ticket.stages : a.value.production_timeline_steps.map((s: any) => ({ ...s, state: s.state === 'completed' ? 'done' : s.state })))
const sentCode = computed(() => card.data.value?.delivery?.handover_code || '')
const disputed = computed(() => a.value?.managed_job_status === 'disputed')
const received = computed(() => ['completed', 'closed'].includes(a.value?.managed_job_status))
// Finished, and nothing is wrong that has to be solved first.
const checking = computed(() => waitsForCheck(a.value) && card.data.value?.problem?.kind !== 'production')
useJobNews(id, reload)
// Only offer an advance step when the server says there is one.
const advanceLabel = computed(() => {
  const step = a.value?.printer_action
  return step?.stage_key && step.action !== 'none' ? step.label : ''
})
const spec = computed(() => Object.entries(a.value?.canonical?.spec_summary || {})
  .filter(([key, value]) => value !== null && value !== '' && value !== 'none' && (key !== 'product_type' || productName(value)))
  .map(([key, value]) => [words(key), typeof value === 'string' && /^([a-z]+(_[a-z]+)*|[A-Z_]+)$/.test(value) ? words(value.toLowerCase()) : value]))
</script>
<template>
  <AppShell>
    <DataState :loading="assignment.loading.value" :error="assignment.error.value" :empty="!a" empty-text="This job is not assigned to your shop." @retry="assignment.reload">
      <template v-if="a">
        <PageHeader back="/printer/jobs" :kicker="a.quote_request_reference" :title="[productName(a.canonical?.spec_summary?.product_type) || 'Print job', a.canonical?.quantity && `${a.canonical.quantity} units`].filter(Boolean).join(' · ')" :subtitle="`${a.shop_name} · ${a.assignment_reference}`"><StatusBadge v-bind="printerStage(a)" /></PageHeader>
        <section class="app-surface p-5"><StageList :stages="stages" /></section>
        <div class="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
          <div class="space-y-5">
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Production</h2>
              <JobProblem v-if="!checking" class="mt-3" :job-id="id" role="printer" :problem="card.data.value?.problem" />
              <p v-if="disputed" class="mt-3 text-sm text-ink" role="status">A dispute is open on this job. Stop here until Printy has looked at it. Payouts are on hold.</p>
              <p v-else-if="checking" class="mt-3 text-sm text-ink" role="status">Finished. Your print manager checks the work now, and you get a message when it can be sent.</p>
              <div v-if="!disputed" class="mt-3 flex flex-wrap gap-2 empty:hidden">
                <template v-if="allowed.includes('accept')">
                  <button type="button" class="btn btn-primary" :disabled="busy" @click="act('accept', 'Job accepted.')">Accept job</button>
                  <button type="button" class="btn btn-danger" :disabled="busy" @click="act('reject', 'Job rejected.')">Reject</button>
                </template>
                <button v-else-if="advanceLabel" type="button" class="btn btn-primary" :disabled="busy" @click="act('advance', 'Progress recorded.')">{{ advanceLabel }}</button>
                <button v-if="a.can_undo" type="button" class="btn btn-quiet" :disabled="busy" @click="act('undo', 'Last step undone.')">Undo last step</button>
              </div>
              <HandoverCode v-if="sentCode" class="mt-3" :code="sentCode" :received="received" />
              <HandoverForm v-else-if="!disputed && allowed.includes('mark_delivered')" class="mt-3" :busy="busy" @dispatch="dispatch" />
              <template v-if="!disputed && !sentCode && !received">
                <input v-model="note" class="field mt-3" aria-label="Note or issue" placeholder="Note, reason for rejecting, or issue">
                <button type="button" class="btn btn-quiet mt-2" :disabled="busy || !note.trim()" @click="act('report-issue', 'Issue reported to the manager.')">Report an issue</button>
              </template>
            </section>
            <JobMessages :job-id="id" role="printer" />
          </div>
          <aside class="space-y-5">
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Specification</h2>
              <p v-if="!a.canonical?.quantity" class="mt-2 text-sm text-danger">The full specification is missing from this job. Confirm it with the print manager before printing.</p>
              <dl class="mt-3 space-y-1 text-sm"><div v-for="[label, value] in spec" :key="String(label)" class="flex justify-between gap-3"><dt class="text-muted">{{ label }}</dt><dd class="text-ink">{{ value }}</dd></div></dl>
              <p class="mt-4 text-sm">Your payout <b class="text-ink">{{ money(a.payout_amount) }}</b></p>
              <p class="text-xs text-muted">{{ a.payout_status_label }}</p>
              <p v-if="a.due_at || a.timing?.due_date" class="mt-2 text-xs text-muted">Due {{ dateTime(a.due_at || a.timing?.due_date) }}</p>
            </section>
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Production files</h2>
              <ul class="mt-2 space-y-1 text-sm"><li v-for="f in asList(files.data.value)" :key="f.id"><a :href="fileUrl(f.download_url)" class="text-action underline">{{ f.original_filename }}</a></li></ul>
              <p v-if="!asList(files.data.value).length" class="mt-2 text-sm text-muted">{{ a.printer_action?.stage_key === 'artwork_check' ? 'No file here: your print manager has the artwork and gives it to you. Confirm the step under Production once you have it.' : 'No files yet.' }}</p>
            </section>
          </aside>
        </div>
      </template>
    </DataState>
  </AppShell>
</template>
