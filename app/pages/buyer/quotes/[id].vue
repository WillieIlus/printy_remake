<script setup lang="ts">
const id = Number(useRoute().params.id)
const quote = useResource(async () => (await api(`dashboard/client/quotes/${id}/`)).quote)
const responses = useResource(() => api('client/responses/'))
const q = computed<any>(() => quote.data.value)
const response = computed<any>(() => q.value?.latest_response)
const extra = computed<any>(() => asList(responses.data.value).find(r => r.request_id === id && r.id === response.value?.id))
// The thread lives on the matching entry of `responses`, not on `latest_response`.
const conversation = computed<any[]>(() => q.value?.responses?.find((r: any) => r.id === response.value?.id)?.conversation || [])
const open = computed(() => ['sent', 'revised', 'modified'].includes(response.value?.status))
const beforeAccept = computed(() => !['accepted', 'closed', 'rejected', 'declined', 'cancelled', 'expired'].includes(q.value?.status))
// The backend keeps uploads open after acceptance while payment is still waiting on artwork.
const artworkDue = computed(() => response.value?.status === 'accepted' && !q.value?.artwork?.approved && extra.value?.payment?.status !== 'paid')
const { busy, run } = useAction()
const reason = ref('')
const reply = ref('')
async function reload() { await Promise.all([quote.reload(), responses.reload()]) }
async function accept() {
  if (await run(() => api(`client/responses/${response.value.id}/accept/`, { method: 'POST', body: {} }), 'Quote accepted.')) reload()
}
async function reject() {
  if (await run(() => api(`client/responses/${response.value.id}/reject/`, { method: 'POST', body: { reason: reason.value } }), 'Quote declined.')) reload()
}
async function question() {
  if (await run(() => api(`client/responses/${response.value.id}/reply/`, { method: 'POST', body: { message_type: 'client_question', message: reply.value } }), 'Message sent to your manager.')) { reply.value = ''; reload() }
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
          <div class="space-y-5">
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Your request</h2>
              <ul class="mt-3 space-y-2 text-sm text-ink">
                <li v-for="(s, i) in q.spec_summary" :key="i">{{ s.quantity }} × {{ s.product_name || s.title }} <span class="text-muted">{{ s.spec_text || [s.sides && words(s.sides.toLowerCase()), s.color_mode].filter(Boolean).join(' · ') }}</span></li>
              </ul>
              <p class="mt-3 text-xs text-muted">Sent {{ dateTime(q.created_at) }}<span v-if="q.assigned_manager"> · Manager: {{ q.assigned_manager.display_name }}</span></p>
            </section>
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Artwork</h2>
              <p class="mt-2 text-sm text-muted">{{ q.artwork?.approved ? 'Artwork approved.' : q.artwork?.review?.note || q.artwork?.reference || (q.artwork?.state === 'missing' ? 'No file received yet.' : words(q.artwork?.review?.state || q.artwork?.state)) }}</p>
              <ul class="mt-2 text-sm"><li v-for="a in q.attachments" :key="a.id"><a :href="localUrl(a.file_url || a.download_url || a.file)" class="text-action underline">{{ a.name || a.original_filename || 'Attached file' }}</a></li></ul>
              <div v-if="beforeAccept || artworkDue" class="mt-4 flex flex-wrap gap-2"><FileInput :busy="busy" @file="upload" /><button v-if="beforeAccept" type="button" class="btn btn-quiet" :disabled="busy" @click="withManager">My manager already has it</button></div>
            </section>
            <section v-if="conversation.length || open" class="app-surface p-5">
              <h2 class="font-bold text-ink">Conversation</h2>
              <ul class="mt-3 space-y-2"><li v-for="m in conversation" :key="m.id" class="rounded-lg bg-canvas p-3 text-sm"><p class="text-xs text-muted">{{ m.sender_name }} · {{ dateTime(m.created_at) }}</p><p class="mt-1 whitespace-pre-line">{{ m.message || m.body }}</p></li></ul>
              <form v-if="open" class="mt-3 space-y-2" @submit.prevent="question"><textarea v-model="reply" class="field" rows="2" aria-label="Question for your manager" placeholder="Ask your manager a question" required /><button class="btn btn-secondary" :disabled="busy">Send</button></form>
            </section>
          </div>
          <aside class="space-y-5">
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Quote</h2>
              <p v-if="!response" class="mt-2 text-sm text-muted">Your manager is preparing the price.</p>
              <template v-else>
                <p class="mt-2 text-3xl font-bold tabular-nums text-ink">{{ money(response.total) }}</p>
                <p v-if="response.per_piece" class="text-xs text-muted">{{ money(response.per_piece) }} each</p>
                <p v-if="response.status === 'rejected'" class="mt-3 text-sm text-ink">You declined this quote.</p>
                <p v-if="response.note" class="mt-3 text-sm text-muted">{{ response.note }}</p>
                <p v-if="response.expires_at && open" class="mt-2 text-xs text-muted">Valid until {{ dateTime(response.expires_at) }}</p>
                <div v-if="open" class="mt-4 space-y-3">
                  <button type="button" class="btn btn-primary w-full" :disabled="busy" @click="accept">Accept quote</button>
                  <details><summary class="cursor-pointer text-sm text-muted">Decline this quote</summary>
                    <form class="mt-2 space-y-2" @submit.prevent="reject"><input v-model="reason" class="field" aria-label="Reason" placeholder="Reason" required><button class="btn btn-danger" :disabled="busy">Decline</button></form>
                  </details>
                </div>
              </template>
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
