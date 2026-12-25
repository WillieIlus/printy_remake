<script setup lang="ts">
const row = (p: any) => ({ id: p.id, to: p.managed_job_id ? `/admin/jobs/${p.managed_job_id}` : undefined, title: `${p.reference} · ${p.payer_name || ''}`, meta: [p.method_label, p.mpesa_receipt_number, dateTime(p.created_at)].filter(Boolean).join(' · '), amount: money(p.amount, p.currency), status: p.status, label: p.status_label })
const run = useResource<any>(() => api('admin/payout-run/'))
const paymentsList = ref<any>(null)
const groups = computed<any[]>(() => run.data.value?.groups || [])
const unprepared = computed<any[]>(() => run.data.value?.unprepared_jobs || [])
const references = reactive<Record<string, string>>({})
const { busy, run: act } = useAction()
const toast = useToast()
const key = (g: any) => `${g.recipient_id}-${g.currency}`
const reasons = (list: any[] = []) => [...new Set(list.map(b => b.detail || words(b.code)))].join(' ')
const jobBlockers = (j: any) => reasons([...(j.blockers || []), ...(j.payees || []).flatMap((p: any) => p.blockers || [])])

async function execute(body: Record<string, any>, question: string) {
  if (!window.confirm(question)) return
  const result = await act(() => api<any>('admin/payout-run/execute/', { method: 'POST', body: { ...body, idempotency_token: crypto.randomUUID() } }))
  if (!result) return
  const notes = (result.results || []).map((r: any) => `${r.recipient_name}: ${words(r.status).toLowerCase()}. ${r.reason || ''}`.trim())
  toast.show(notes.join(' ') || 'Payout run recorded.')
  run.reload()
}
async function markPaid(g: any) {
  if (!window.confirm(`Record ${money(g.total, g.currency)} to ${g.recipient_name} as already paid outside Printy?`)) return
  if (await act(() => api('admin/payout-run/mark-paid-externally/', { method: 'POST', body: { payout_ids: g.payout_ids, reference: references[key(g)] } }), 'Payment recorded.')) run.reload()
}
</script>
<template>
  <AppShell>
    <AdminList ref="paymentsList" title="Payments" path="admin/payments/" :row="row" />
    <PaymentReviewList @resolved="paymentsList?.reload()" />
    <PayoutReview />
    <section class="mt-5">
      <h2 class="font-bold text-ink">Payouts due</h2>
      <DataState :loading="run.loading.value" :error="run.error.value" :empty="!groups.length && !unprepared.length" empty-text="Nothing is due for payout. Money is released after the client confirms delivery." @retry="run.reload">
        <p v-if="run.data.value?.mode === 'sandbox'" class="mt-1 text-sm text-muted">M-Pesa is in sandbox mode. No real money moves.</p>
        <ul class="mt-3 space-y-3">
          <li v-for="j in unprepared" :key="`job-${j.job_id}`" class="app-surface p-5">
            <NuxtLink :to="`/admin/jobs/${j.job_id}`" class="font-semibold text-ink underline">{{ j.job_code }}</NuxtLink>
            <ul class="mt-2 text-sm text-ink"><li v-for="p in j.payees" :key="p.role" class="flex justify-between gap-3"><span>{{ p.recipient_name }} <span class="text-muted">({{ p.role }})</span></span><b class="tabular-nums">{{ money(p.amount) }}</b></li></ul>
            <p v-if="jobBlockers(j)" class="mt-2 text-sm text-danger">{{ jobBlockers(j) }}</p>
            <button type="button" class="btn btn-secondary mt-3" :disabled="busy" @click="execute({ job_ids: [j.job_id] }, j.executable ? `Send the payouts for ${j.job_code} with M-Pesa?` : `Create the payout records for ${j.job_code}?`)">{{ j.executable ? 'Pay with M-Pesa' : 'Prepare payouts' }}</button>
          </li>
          <li v-for="g in groups" :key="key(g)" class="app-surface p-5">
            <div class="flex justify-between gap-3"><b class="text-ink">{{ g.recipient_name }}</b><b class="tabular-nums text-ink">{{ money(g.total, g.currency) }}</b></div>
            <p class="text-sm text-muted">{{ g.lines.map((l: any) => l.job_code).join(', ') }} · {{ g.recipient_phone || 'No phone number' }}</p>
            <p v-if="g.blockers.length" class="mt-2 text-sm text-danger">{{ reasons(g.blockers) }}</p>
            <div class="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" class="btn btn-primary" :disabled="busy || !g.executable" @click="execute({ payout_ids: g.payout_ids }, `Send ${money(g.total, g.currency)} to ${g.recipient_name} with M-Pesa?`)">Pay with M-Pesa</button>
              <form class="flex flex-wrap gap-2" @submit.prevent="markPaid(g)">
                <input v-model="references[key(g)]" class="field max-w-[220px]" aria-label="Transfer reference" placeholder="Transfer reference" required>
                <button class="btn btn-quiet" :disabled="busy">Mark as paid outside Printy</button>
              </form>
            </div>
          </li>
        </ul>
      </DataState>
    </section>
  </AppShell>
</template>
