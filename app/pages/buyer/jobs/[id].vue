<script setup lang="ts">
import { paymentStateLabel } from '../../../utils/payment'

const id = Number(useRoute().params.id)
const tracked = useResource(async () => (await api(`dashboard/client/tracked-jobs/${id}/`)).job)
const files = useResource(() => api(`managed-jobs/${id}/files/`))
const card = useResource(async () => (await api(`managed-jobs/${id}/card/`)).jobs?.[0])
// The list row is the only place that names the quote, the total and the manager together.
const row = useResource(async () => asList(await api('dashboard/client/jobs/')).find(j => j.id === id))
const job = computed<any>(() => tracked.data.value)
const step = computed<any>(() => job.value?.next_step)
// Before dispatch there is no code to type, and printy_api refuses the confirmation.
const onItsWay = computed(() => !!job.value?.can_confirm_completion && !!job.value?.handover_code)
// Internal notes add nothing for a client, and "Delivered" is recorded when the parcel leaves, not when it arrives.
const INTERNAL = ['Action recorded', 'Production update', 'Stage started', 'Handed off', 'Stage correction recorded']
const history = computed<any[]>(() => (card.data.value?.thread || []).filter((e: any) => e.type !== 'message' && !INTERNAL.includes(e.title) && (e.title !== 'Issue raised' || e.actor?.role === 'buyer')).map((e: any) => (e.title === 'Delivered' ? { ...e, title: 'Sent to you' } : e)).reverse())
const who = (role?: string) => (role === 'buyer' ? 'You' : role === 'manager' ? 'Your print manager' : 'Printy')
const { contacts } = useLive()
const code = ref('')
const wrong = ref('')
const { busy, run } = useAction()
const toast = useToast()
const reload = () => Promise.all([tracked.reload(), files.reload(), card.reload(), row.reload()])
useJobNews(id, reload)
async function confirm() {
  wrong.value = ''
  await run(async () => {
    // The server says how many tries are left. That has to stay on screen, next to the field.
    try { await api(`managed-jobs/${id}/actions/next/`, { method: 'POST', body: { code: 'confirm_delivery', handover_code: handoverCode(code.value) } }) }
    catch (e) { wrong.value = errorMessage(e); return }
    toast.show('Delivery confirmed. Thank you.')
    await reload()
  })
}
async function upload(file: File) {
  const form = new FormData()
  form.append('file', file)
  if (await run(() => api(`managed-jobs/${id}/files/artwork/`, { method: 'POST', body: form }), 'Artwork uploaded.')) reload()
}
</script>
<template>
  <AppShell>
    <DataState :loading="tracked.loading.value" :error="tracked.error.value" @retry="reload">
      <template v-if="job">
        <PageHeader back="/buyer/jobs" :kicker="job.job_code" :title="job.short_title || job.title" :subtitle="job.short_title ? job.title : ''"><StatusBadge v-bind="jobStage(job)" /></PageHeader>
        <section class="app-surface p-5"><StageList :stages="job.ticket?.stages || job.stages" /><p v-if="job.due_at && !job.handover_code" class="mt-4 text-xs text-muted">Expected by {{ dateTime(job.due_at) }}<span v-if="job.is_late" class="text-danger"> · running late</span></p></section>
        <div class="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
          <div class="space-y-5">
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Next step</h2>
              <JobProblem class="mt-3" :job-id="id" role="buyer" :problem="card.data.value?.problem" />
              <template v-if="onItsWay">
                <p class="mt-1 text-sm text-ink">{{ card.data.value?.problem ? 'When it arrives, type' : 'Your order is on its way. Type' }} the handover code that comes with the parcel.</p>
                <p class="mt-1 text-sm text-muted">Only do this once the order is in your hands. It completes the job and releases the payment.</p>
                <form class="mt-3 space-y-2" novalidate @submit.prevent="confirm">
                  <label class="label" for="handover">Handover code</label>
                  <input id="handover" v-model="code" class="field max-w-xs font-bold uppercase tracking-[.18em]" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" :aria-invalid="!!wrong" aria-describedby="handover-wrong">
                  <p id="handover-wrong" role="alert" class="text-sm text-danger">{{ wrong }}</p>
                  <div class="flex flex-wrap items-center gap-2">
                    <button class="btn btn-primary" :disabled="busy || !handoverCode(code)">I received it</button>
                    <button type="button" class="btn btn-quiet" @click="code = job.handover_code">No code on the parcel? Fill it in</button>
                  </div>
                </form>
              </template>
              <template v-else>
                <p class="mt-1 text-sm font-semibold text-ink">{{ step?.headline || job.stage_note }}</p>
                <p v-if="step?.waiting_label" class="mt-1 text-sm text-muted">{{ step.waiting_label }}{{ step.reassurance ? `. ${step.reassurance}.` : '' }}</p>
                <FileInput v-if="job.artwork_required || job.artwork_missing" class="mt-3" :busy="busy" @file="upload" />
              </template>
            </section>
            <JobMessages :job-id="id" role="buyer" :names="{ client: row.data.value?.manager_name }" />
          </div>
          <aside class="space-y-5">
            <section v-if="row.data.value" class="app-surface p-5">
              <h2 class="font-bold text-ink">Your order</h2>
              <dl class="mt-3 space-y-2 text-sm">
                <div class="flex justify-between gap-3"><dt class="text-muted">{{ row.data.value.payment_confirmed ? 'Total paid' : 'Order total' }}</dt><dd class="font-bold tabular-nums text-ink">{{ money(row.data.value.pricing?.client_total) }}</dd></div>
                <div class="flex justify-between gap-3"><dt class="text-muted">Print manager</dt><dd class="text-right text-ink">{{ contacts[`job:${id}:client`]?.name || row.data.value.manager_name }}<span v-if="row.data.value.manager_verification_detail" class="block text-xs text-muted">{{ row.data.value.manager_verification_detail }}</span></dd></div>
              </dl>
              <p v-if="row.data.value.payment_state" class="mt-2 text-xs text-muted">Payment: {{ paymentStateLabel(row.data.value) }}</p>
              <NuxtLink v-if="row.data.value.quote_request_id" :to="`/buyer/quotes/${row.data.value.quote_request_id}`" class="btn btn-secondary mt-4 w-full">See the quote</NuxtLink>
            </section>
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Artwork and files</h2>
              <p v-if="job.artwork_status_label" class="mt-1 text-sm text-muted">{{ job.artwork_status_label }}</p>
              <ul class="mt-2 space-y-1 text-sm"><li v-for="f in asList(files.data.value)" :key="f.id"><a :href="fileUrl(f.download_url)" class="text-action underline">{{ f.original_filename }}</a> <span class="text-xs text-muted">v{{ f.version }}</span></li></ul>
            </section>
            <section v-if="history.length" class="app-surface p-5">
              <h2 class="font-bold text-ink">History</h2>
              <ol class="mt-3 space-y-2 text-sm"><li v-for="e in history" :key="e.id"><b class="text-ink">{{ e.title }}</b><span class="block text-xs text-muted">{{ who(e.actor?.role) }} · {{ dateTime(e.at) }}</span></li></ol>
            </section>
            <DisputeForm :job-id="id" :disputed="job.dispute_open" @opened="reload" />
          </aside>
        </div>
      </template>
    </DataState>
  </AppShell>
</template>
