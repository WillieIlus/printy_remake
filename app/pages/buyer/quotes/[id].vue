<script setup lang="ts">
const id = Number(useRoute().params.id)
const quote = useResource(async () => (await api(`dashboard/client/quotes/${id}/`)).quote)
const responses = useResource(() => api('client/responses/'))
const q = computed<any>(() => quote.data.value)
const response = computed<any>(() => q.value?.latest_response)
const extra = computed<any>(() => asList(responses.data.value).find(r => r.request_id === id && r.id === response.value?.id))
const open = computed(() => ['sent', 'revised', 'modified'].includes(response.value?.status))
const beforeAccept = computed(() => !['accepted', 'closed', 'rejected', 'declined', 'cancelled', 'expired'].includes(q.value?.status))
// The backend keeps uploads open after acceptance while payment is still waiting on artwork.
const artworkDue = computed(() => response.value?.status === 'accepted' && !q.value?.artwork?.approved && extra.value?.payment?.status !== 'paid')
const { contacts } = useLive()
onMounted(loadContacts)
// The same name as in the chat. A manager's profile can carry a different display name.
const managerName = computed(() => contacts.value[`quote:${id}`]?.name || q.value?.assigned_manager?.display_name)
const { busy, run } = useAction()
const reason = ref('')
const change = ref('')
const quantity = ref<number | ''>('')
const changing = ref(false)
const asked = computed<any>(() => q.value?.request_snapshot?.request_details || {})
const speeds = computed<any[]>(() => (open.value && response.value?.speed_options) || [])
const speed = computed(() => response.value?.speed?.key || 'standard')
// Older offers of the same request. The newest is the one shown in full.
const earlier = computed<any[]>(() => (q.value?.responses || []).filter((r: any) => r.id !== response.value?.id && r.total))
const brief = computed<[string, string][]>(() => {
  const inputs = q.value?.request_snapshot?.calculator_inputs || {}
  const rows = Object.entries(inputs).filter(([k, v]) => !['quantity', 'product_type'].includes(k) && typeof v === 'string' && v && v !== 'none').map(([k, v]) => [words(k), /^[a-z_]+$|^[A-Z_]+$/.test(v as string) ? words((v as string).toLowerCase()) : v])
  return [...rows, ['Speed you asked for', words(asked.value.speed)], ['Delivery area', asked.value.delivery_location], ['Notes', q.value?.notes]].filter(r => r[1]) as [string, string][]
})
async function reload() { await Promise.all([quote.reload(), responses.reload()]) }
useQuoteNews(id, reload)
// After a new price or date the backend refuses to accept until the client has confirmed that change.
const priceChange = computed(() => (open.value && extra.value?.price_updated ? extra.value : null))
const newDate = computed(() => (open.value && extra.value?.date_updated ? extra.value.date_updated_new : null))
async function accept() {
  const base = `client/responses/${response.value.id}`
  const accepted = await run(async () => {
    if (extra.value?.price_updated) await api(`${base}/acknowledge/`, { method: 'POST', body: {} })
    if (extra.value?.date_updated) await api(`${base}/acknowledge-date/`, { method: 'POST', body: {} })
    return api(`${base}/accept/`, { method: 'POST', body: {} })
  }, 'Quote accepted.')
  if (accepted) reload()
}
async function reject() {
  if (await run(() => api(`client/responses/${response.value.id}/reject/`, { method: 'POST', body: { reason: reason.value } }), 'Quote declined.')) reload()
}
async function requestChange() {
  const body: Record<string, any> = { message_type: 'client_change_request', message: change.value.trim() }
  if (quantity.value) { body.proposed_quantity = quantity.value; body.message += `
New quantity: ${quantity.value}` }
  if (await run(() => api(`client/responses/${response.value.id}/reply/`, { method: 'POST', body }), 'Change request sent to your manager.')) { change.value = ''; quantity.value = ''; changing.value = false; reload() }
}
async function chooseSpeed(key: string) {
  if (key !== speed.value && await run(() => api(`client/responses/${response.value.id}/speed/`, { method: 'POST', body: { speed_tier: key } }), 'Speed changed. The price is updated.')) reload()
}
async function withdraw() {
  if (!window.confirm('Withdraw this request? Your manager will stop working on it.')) return
  if (await run(() => api(`quote-requests/${id}/cancel/`, { method: 'POST', body: {} }), 'Request withdrawn.')) reload()
}
async function upload(file: File) {
  const form = new FormData()
  form.append('file', file)
  form.append('name', file.name)
  if (await run(() => api(`quote-requests/${id}/attachments/`, { method: 'POST', body: form }), 'Artwork sent for review.')) reload()
}
async function withManager() {
  if (await run(() => api(`quote-requests/${id}/artwork/`, { method: 'POST', body: { state: 'with_manager' } }), 'Your manager has been told they already have the artwork.')) reload()
}
</script>
<template>
  <AppShell>
    <DataState :loading="quote.loading.value" :error="quote.error.value" @retry="reload">
      <template v-if="q">
        <PageHeader back="/buyer/quotes" :kicker="q.code" :title="q.spec_summary?.[0]?.title || 'Print request'"><StatusBadge v-bind="quoteStatus(q)" /></PageHeader>
        <div class="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
          <!-- On a phone the price comes before the chat. -->
          <div class="contents lg:block lg:space-y-5">
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Your request</h2>
              <ul class="mt-3 space-y-2 text-sm text-ink">
                <li v-for="(s, i) in q.spec_summary" :key="i">{{ s.quantity }} × {{ s.product_name || s.title }} <span class="text-muted">{{ s.spec_text || [s.sides && words(s.sides.toLowerCase()), s.color_mode].filter(Boolean).join(' · ') }}</span></li>
              </ul>
              <dl v-if="brief.length" class="mt-4 grid gap-x-8 gap-y-2 border-t border-line pt-4 text-sm sm:grid-cols-2"><div v-for="[label, value] in brief" :key="label" class="flex justify-between gap-3"><dt class="text-muted">{{ label }}</dt><dd class="text-right text-ink">{{ value }}</dd></div></dl>
              <p class="mt-4 text-xs text-muted">Sent {{ dateTime(q.created_at) }}</p>
              <button v-if="beforeAccept && !q.managed_job" type="button" class="btn btn-quiet mt-3" :disabled="busy" @click="withdraw">Withdraw request</button>
            </section>
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Artwork</h2>
              <p class="mt-2 text-sm text-muted">{{ q.artwork?.approved ? 'Artwork approved.' : q.artwork?.review?.note || q.artwork?.reference || (q.artwork?.state === 'missing' ? 'No file received yet.' : words(q.artwork?.review?.state || q.artwork?.state)) }}</p>
              <ul class="mt-2 text-sm"><li v-for="a in q.attachments" :key="a.id"><a :href="fileUrl(a.file_url || a.download_url || a.file)" class="text-action underline">{{ a.name || a.original_filename || 'Attached file' }}</a></li></ul>
              <div v-if="beforeAccept || artworkDue" class="mt-4 flex flex-wrap gap-2"><FileInput :busy="busy" @file="upload" /><button v-if="beforeAccept" type="button" class="btn btn-quiet" :disabled="busy" @click="withManager">My manager already has it</button></div>
            </section>
            <QuoteMessages v-if="response" class="order-last lg:order-none" :quote="q" role="buyer" @sent="reload" />
          </div>
          <aside class="space-y-5">
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Quote</h2>
              <template v-if="['cancelled', 'rejected'].includes(quoteStatus(q).status) && response?.status !== 'rejected'">
                <p class="mt-2 text-sm text-ink">{{ quoteStatus(q).status === 'cancelled' ? 'You withdrew this request.' : 'Your manager could not take this request.' }}</p>
                <p v-if="q.decline_reason" class="mt-2 whitespace-pre-line text-sm text-muted">Reason: {{ q.decline_reason }}</p>
                <NuxtLink to="/quote" class="btn btn-secondary mt-3">Start a new request</NuxtLink>
              </template>
              <p v-else-if="!response" class="mt-2 text-sm text-muted">Your manager is preparing the price.</p>
              <template v-else>
                <p class="mt-2 text-3xl font-bold tabular-nums text-ink">{{ money(response.total) }}</p>
                <p v-if="response.per_piece" class="text-xs text-muted">{{ money(response.per_piece) }} each</p>
                <p v-if="priceChange" class="mt-3 rounded-lg border border-line bg-canvas p-3 text-sm text-ink" role="status">Your manager changed the price from <span class="tabular-nums">{{ money(priceChange.price_updated_old_total) }}</span> to <b class="tabular-nums">{{ money(priceChange.price_updated_new_total) }}</b>.</p>
                <p v-if="newDate" class="mt-3 rounded-lg border border-line bg-canvas p-3 text-sm text-ink" role="status">Your manager changed the date. It will be ready by <b>{{ dateTime(newDate) }}</b>.</p>
                <p v-if="response.status === 'rejected'" class="mt-3 text-sm text-ink">You declined this quote.</p>
                <p v-if="response.note" class="mt-3 text-sm text-muted">{{ response.note }}</p>
                <p v-if="response.expires_at && open" class="mt-2 text-xs text-muted">Valid until {{ dateTime(response.expires_at) }}</p>
                <fieldset v-if="speeds.length > 1" class="mt-4 space-y-2" :disabled="busy">
                  <legend class="label">Speed</legend>
                  <label v-for="o in speeds" :key="o.key" class="flex cursor-pointer items-center gap-3 rounded-lg border border-line p-3 text-sm">
                    <input type="radio" name="speed" :value="o.key" :checked="o.key === speed" @change="chooseSpeed(o.key)">
                    <span class="flex-1"><b class="block text-ink">{{ o.label }}</b><span class="text-xs text-muted">Ready in about {{ o.turnaround_hours }} working hours</span></span>
                    <span class="font-bold tabular-nums text-ink">{{ money(o.price) }}</span>
                  </label>
                </fieldset>
                <p v-else-if="open && asked.speed && asked.speed !== speed" class="mt-3 text-sm text-muted">You asked for {{ words(asked.speed).toLowerCase() }} printing. This price is for standard speed. Ask your manager if you need it sooner.</p>
                <div v-if="open" class="mt-4 space-y-3">
                  <button type="button" class="btn btn-primary w-full" :disabled="busy" @click="accept">{{ priceChange ? 'Accept the new price' : newDate ? 'Accept the new date' : 'Accept quote' }}</button>
                  <button type="button" class="btn btn-secondary w-full" :aria-expanded="changing" @click="changing = !changing">Request a change</button>
                  <form v-if="changing" class="space-y-2" @submit.prevent="requestChange">
                    <label class="label" for="change">What should change?</label>
                    <textarea id="change" v-model="change" class="field" rows="3" required />
                    <label class="label" for="change-qty">New quantity (optional)</label>
                    <input id="change-qty" v-model.number="quantity" type="number" min="1" class="field">
                    <button class="btn btn-primary" :disabled="busy || !change.trim()">Send change request</button>
                  </form>
                  <details><summary class="cursor-pointer text-sm text-muted">Decline this quote</summary>
                    <form class="mt-2 space-y-2" @submit.prevent="reject"><input v-model="reason" class="field" aria-label="Reason" placeholder="Reason" required><button class="btn btn-danger" :disabled="busy">Decline</button></form>
                  </details>
                </div>
                <div v-if="earlier.length" class="mt-4 border-t border-line pt-3">
                  <h3 class="mini-label">Earlier prices</h3>
                  <ul class="mt-2 space-y-1 text-sm"><li v-for="r in earlier" :key="r.id" class="flex justify-between gap-3 text-muted"><span>{{ dateTime(r.sent_at || r.created_at) }}</span><span class="tabular-nums">{{ money(r.total) }}</span></li></ul>
                </div>
              </template>
            </section>
            <section v-if="q.assigned_manager" class="app-surface flex items-center gap-4 p-5">
              <ChatAvatar :name="managerName" :src="contacts[`quote:${id}`]?.avatar_url" :online="contacts[`quote:${id}`]?.online" :size="52" />
              <div class="min-w-0">
                <p class="mini-label">Your print manager</p>
                <p class="font-bold text-ink">{{ managerName }}</p>
                <p class="text-xs text-muted">{{ [q.assigned_manager.verification_detail, q.assigned_manager.trust_signal?.text].filter(Boolean).join(' · ') }}</p>
              </div>
            </section>
            <section v-if="extra?.payment && extra.payment.status !== 'paid' && !q.managed_job" class="app-surface p-5">
              <h2 class="mb-3 font-bold text-ink">Payment</h2>
              <p v-if="q.artwork?.payment_block_reason" class="mb-3 text-sm text-danger">{{ q.artwork.payment_block_reason }}</p>
              <MpesaPayment :payment-id="extra.payment.id" :amount="response.total" @paid="reload" />
            </section>
            <section v-if="q.managed_job" class="app-surface p-5">
              <p class="text-sm text-ink">Paid. Job {{ q.managed_job.managed_reference }} is in progress.</p>
              <NuxtLink :to="`/buyer/jobs/${q.managed_job.id}`" class="btn btn-primary mt-3 w-full">Track this job</NuxtLink>
            </section>
          </aside>
        </div>
      </template>
    </DataState>
  </AppShell>
</template>
