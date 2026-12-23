<script setup lang="ts">
const id = Number(useRoute().params.id)
const detail = useResource(async () => (await api(`dashboard/partner/quotes/${id}/`)).quote)
const card = useResource(async () => (await api(`quote-cards/request/${id}/`)).quotes?.[0])
const q = computed<any>(() => detail.data.value)
const response = computed<any>(() => q.value?.latest_response)
const canPrice = computed(() => q.value && !q.value.managed_job && !['accepted', 'closed', 'rejected', 'declined', 'cancelled'].includes(q.value.status))
const { busy, run } = useAction()
const options = ref<any[] | null>(null)
const missing = ref<string[]>([])
const shopId = ref<number | null>(null)
const markup = ref(25)
const note = ref('')
const prepared = ref<any>(null)
const sent = ref<any>(null)
const declineReason = ref('')
const artworkNote = ref('')
const reply = ref('')
const share = ref<{ share_url: string; whatsapp_text: string } | null>(null)
const toast = useToast()
const shareable = computed(() => ['sent', 'revised', 'modified', 'accepted'].includes(response.value?.status))
const reload = () => Promise.all([detail.reload(), card.reload()])

async function findPrices() {
  const result = await run(() => api(`dashboard/partner/quotes/${id}/shop-options/`, { method: 'POST', body: {} }))
  if (!result) return
  options.value = result.results || []
  missing.value = result.missing_fields || []
  shopId.value = options.value!.find(o => o.can_produce !== false)?.shop_id ?? null
}
async function prepare() {
  const option = options.value?.find(o => o.shop_id === shopId.value)
  if (!option) return
  prepared.value = await run(() => api(`dashboard/partner/quotes/${id}/prepare/`, {
    method: 'POST',
    body: {
      shop: option.shop_id,
      pricing_snapshot: { currency: 'KES', selected_shops: [{ id: option.shop_id, slug: option.shop_slug, preview: option.preview_snapshot }] },
      markup_pct: String(markup.value),
      note: note.value,
    },
  }), 'Quote prepared. Review it, then send it to the client.')
  if (prepared.value) reload()
}
async function send() {
  const result = await run(() => api(`dashboard/partner/quotes/${id}/send-to-client/`, { method: 'POST', body: {} }), 'Quote sent to the client.')
  if (result) { sent.value = result; prepared.value = null; options.value = null; reload() }
}
async function decline() {
  if (await run(() => api(`dashboard/partner/quotes/${id}/decline/`, { method: 'POST', body: { reason: declineReason.value } }), 'Request declined.')) reload()
}
async function sendReply() {
  if (await run(() => api(`shop/responses/${response.value.id}/reply/`, { method: 'POST', body: { message: reply.value } }), 'Reply sent.')) { reply.value = ''; reload() }
}
async function createShare() {
  share.value = await run(() => api(`quotes/${id}/share/`, { method: 'POST', body: {} })) || share.value
}
async function copyShare() {
  try { await navigator.clipboard.writeText(share.value!.whatsapp_text); toast.show('Message copied.') }
  catch { toast.show('Copying is blocked here. Select the text instead.', 'error') }
}
async function artwork(action: 'approve' | 'manager_holds' | 'request_changes') {
  if (await run(() => api(`quote-requests/${id}/artwork/`, { method: 'POST', body: { action, note: artworkNote.value } }), 'Artwork decision saved.')) reload()
}
</script>
<template>
  <AppShell>
    <DataState :loading="detail.loading.value" :error="detail.error.value" @retry="reload">
      <template v-if="q">
        <PageHeader back="/manager/quotes" :kicker="q.code" :title="card.data.value?.spec?.summary || words(q.product) || 'Print request'" :subtitle="`Client: ${q.client_name || q.customer_name}`"><StatusBadge :status="q.status" :label="q.status_label" /></PageHeader>
        <section v-if="q.ticket?.stages" class="app-surface mb-5 p-5"><StageList :stages="q.ticket.stages" /></section>
        <div class="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
          <div class="space-y-5">
            <section v-if="canPrice" class="app-surface p-5">
              <div class="flex flex-wrap items-center justify-between gap-3"><h2 class="font-bold text-ink">Price this request</h2><button type="button" class="btn btn-secondary" :disabled="busy" @click="findPrices">{{ options ? 'Refresh prices' : 'Find production prices' }}</button></div>
              <p v-if="options && !options.length" class="mt-3 text-sm text-muted">No print shop can price this yet.<span v-if="missing.length"> Missing: {{ missing.join(', ') }}.</span></p>
              <form v-if="options?.length" class="mt-4 space-y-3" @submit.prevent="prepare">
                <label v-for="o in options" :key="o.shop_id" class="flex cursor-pointer items-center gap-3 rounded-lg border border-line p-3">
                  <input v-model="shopId" type="radio" :value="o.shop_id" :disabled="o.can_produce === false">
                  <span class="min-w-0 flex-1"><b class="block text-sm text-ink">{{ o.name }}</b><span class="text-xs text-muted">{{ o.estimated_turnaround ? `Turnaround ${o.estimated_turnaround}` : o.can_produce === false ? 'Cannot produce this' : '' }}</span></span>
                  <span class="text-sm font-bold tabular-nums text-ink">{{ money(o.production_cost) }}</span>
                </label>
                <div class="grid gap-3 sm:grid-cols-[140px_1fr]">
                  <div><label class="label" for="markup">Markup %</label><input id="markup" v-model.number="markup" type="number" min="0" step="0.5" class="field" required></div>
                  <div><label class="label" for="qnote">Note to client</label><input id="qnote" v-model="note" class="field"></div>
                </div>
                <button class="btn btn-primary" :disabled="busy || !shopId">Prepare quote</button>
              </form>
              <dl v-if="prepared" class="mt-4 space-y-1 rounded-lg bg-canvas p-4 text-sm">
                <div class="flex justify-between"><dt>Printer total</dt><dd>{{ money(prepared.printer_total) }}</dd></div>
                <div class="flex justify-between"><dt>Your markup</dt><dd>{{ money(prepared.markup_amount) }}</dd></div>
                <div class="flex justify-between"><dt>Printy fee</dt><dd>{{ money(prepared.printy_fee) }}</dd></div>
                <div class="flex justify-between font-bold text-ink"><dt>Client pays</dt><dd>{{ money(prepared.manager_total_to_client) }}</dd></div>
                <button type="button" class="btn btn-primary mt-3 w-full" :disabled="busy" @click="send">Send to client</button>
              </dl>
              <button v-else-if="['draft', 'pending'].includes(response?.status)" type="button" class="btn btn-primary mt-4" :disabled="busy" @click="send">Send prepared quote ({{ money(response.total) }})</button>
            </section>
            <section v-if="sent?.claim_token || sent?.client_invite_token" class="app-surface p-5">
              <h2 class="font-bold text-ink">Client has no account yet</h2>
              <p class="mt-2 break-all text-sm text-muted">Share this link so they can set a password: <NuxtLink :to="`/client-invite?token=${sent.client_invite_token || sent.claim_token}`" class="text-action underline">/client-invite?token={{ sent.client_invite_token || sent.claim_token }}</NuxtLink></p>
            </section>
            <section v-if="response?.conversation?.length || shareable" class="app-surface p-5">
              <h2 class="font-bold text-ink">Messages about this quote</h2>
              <p v-if="!response.conversation?.length" class="mt-2 text-sm text-muted">No messages yet.</p>
              <ul class="mt-3 space-y-2"><li v-for="m in response.conversation" :key="m.id" class="rounded-lg bg-canvas p-3 text-sm"><p class="text-xs text-muted">{{ m.sender_name }} · {{ dateTime(m.created_at) }}</p><p class="mt-1 whitespace-pre-line">{{ m.message }}</p></li></ul>
              <form class="mt-3 space-y-2" @submit.prevent="sendReply"><textarea v-model="reply" class="field" rows="2" aria-label="Reply to your client" placeholder="Reply to your client" required /><button class="btn btn-secondary" :disabled="busy">Send reply</button></form>
            </section>
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Artwork</h2>
              <p class="mt-2 text-sm text-muted">{{ q.artwork?.approved ? 'Approved.' : q.artwork?.reference || words(q.artwork?.review?.state || q.artwork?.state) }}</p>
              <ul class="mt-2 text-sm"><li v-for="a in q.attachments" :key="a.id"><a :href="localUrl(a.file_url || a.download_url || a.file)" class="text-action underline">{{ a.name || a.original_filename || 'Attached file' }}</a></li></ul>
              <div v-if="!q.artwork?.approved && (!q.managed_job || q.attachments?.length)" class="mt-3 space-y-2">
                <input v-model="artworkNote" class="field" aria-label="Artwork note" placeholder="Note (needed when asking for changes)">
                <div class="flex flex-wrap gap-2">
                  <button type="button" class="btn btn-secondary" :disabled="busy || !q.attachments?.length" @click="artwork('approve')">Approve file</button>
                  <button type="button" class="btn btn-quiet" :disabled="busy || !q.attachments?.length" @click="artwork('request_changes')">Request changes</button>
                  <button type="button" class="btn btn-quiet" :disabled="busy" @click="artwork('manager_holds')">I already hold the file</button>
                </div>
              </div>
            </section>
          </div>
          <aside class="space-y-5">
            <ClientLink v-if="q.client_phone" :request-id="id" />
            <section v-if="shareable" class="app-surface p-5">
              <h2 class="font-bold text-ink">Share this quote</h2>
              <button type="button" class="btn btn-secondary mt-3" :disabled="busy" @click="createShare">{{ share ? 'Create a new link' : 'Create share link' }}</button>
              <template v-if="share">
                <p class="mt-3 break-all text-sm"><a :href="share.share_url" target="_blank" rel="noopener" class="text-action underline">{{ share.share_url }}</a></p>
                <textarea class="field mt-2 text-xs" rows="6" readonly aria-label="WhatsApp message" :value="share.whatsapp_text" />
                <button type="button" class="btn btn-quiet mt-2" @click="copyShare">Copy message</button>
              </template>
            </section>
            <section class="app-surface p-5">
              <h2 class="font-bold text-ink">Money</h2>
              <dl class="mt-3 space-y-1 text-sm">
                <div class="flex justify-between"><dt class="text-muted">Client total</dt><dd class="font-bold text-ink">{{ money(q.client_total) }}</dd></div>
                <div class="flex justify-between"><dt class="text-muted">Production</dt><dd>{{ money(q.production_cost) }}</dd></div>
                <div class="flex justify-between"><dt class="text-muted">Your margin</dt><dd>{{ money(q.manager_margin ?? q.gross_margin) }}</dd></div>
              </dl>
              <NuxtLink v-if="q.managed_job" :to="`/manager/jobs/${q.managed_job.id}`" class="btn btn-primary mt-4 w-full">Open job</NuxtLink>
            </section>
            <section v-if="canPrice" class="app-surface p-5">
              <details><summary class="cursor-pointer text-sm text-muted">Decline this request</summary>
                <form class="mt-2 space-y-2" @submit.prevent="decline"><input v-model="declineReason" class="field" aria-label="Reason for declining" placeholder="Reason shown to client" required><button class="btn btn-danger" :disabled="busy">Decline</button></form>
              </details>
            </section>
          </aside>
        </div>
      </template>
    </DataState>
  </AppShell>
</template>
