<script setup lang="ts">
// Signed single-job link a manager sends to a client without an account. Actions are unlocked by an SMS code.
const route = useRoute()
const base = `client-portal/links/${route.params.token}/`
const { data, error, loading, reload } = useResource<any>(() => api(base))
const code = ref('')
const codeSent = ref(false)
const otp = ref('')
// The price is only sent once the phone is verified. An older printy_api does not send it.
const offer = ref<any>(null)
const { busy, run } = useAction()
async function sendCode() {
  const result = await run(() => api(`${base}otp/request/`, { method: 'POST', body: {} }), 'Code sent to your phone.')
  if (result) codeSent.value = true
}
async function verify() {
  const result = await run(() => api(`${base}otp/verify/`, { method: 'POST', body: { code: code.value.trim() } }), 'Phone verified.')
  if (result) { otp.value = result.otp_token; offer.value = result.offer }
}
async function upload(file: File) {
  const form = new FormData()
  form.append('file', file)
  form.append('otp_token', otp.value)
  if (await run(() => api(`${base}artwork/`, { method: 'POST', body: form }), 'Artwork sent to your manager.')) reload()
}
async function pay() {
  const paying = await run(async () => {
    // The changed price or date is shown above the button; paying confirms it.
    if (offer.value?.price_updated || offer.value?.date_updated) {
      await api(`${base}acknowledge/`, { method: 'POST', body: { otp_token: otp.value, acknowledge: 'both' } })
      offer.value = { ...offer.value, price_updated: false, date_updated: false }
    }
    return api(`${base}payment/`, { method: 'POST', body: { otp_token: otp.value } })
  }, 'Check your phone to complete the M-Pesa payment.')
  if (paying) reload()
}
</script>
<template>
  <PublicShell>
    <div class="mx-auto max-w-[640px]">
      <PageHeader title="Your print order" />
      <DataState :loading="loading" :error="error" @retry="reload">
        <section v-if="data" class="app-surface space-y-4 p-6">
          <div class="flex items-center justify-between gap-3"><b class="text-ink">{{ data.code }}</b><StatusBadge :status="data.is_job ? 'accepted' : data.status" :label="data.is_job ? 'Order confirmed' : data.status_label" /></div>
          <p v-if="data.payment_state_label" class="text-sm text-ink">Payment: {{ data.payment_state_label }}</p>
          <p v-if="data.payment_state === 'awaiting_confirmation'" class="rounded-lg bg-canvas p-3 text-sm text-ink" role="status">Printy has not confirmed this payment. Check your M-Pesa messages and refresh; do not start another payment while it is pending or under review.</p>
          <p v-if="data.due_date" class="text-sm text-muted">Due {{ dateTime(data.due_date) }}</p>
          <template v-if="!otp">
            <button type="button" class="btn btn-secondary" :disabled="busy" @click="sendCode">{{ codeSent ? 'Send a new code' : 'Send me a verification code' }}</button>
            <form v-if="codeSent" class="flex gap-2" @submit.prevent="verify"><input v-model="code" class="field" inputmode="numeric" autocomplete="one-time-code" aria-label="Verification code" required><button class="btn btn-primary" :disabled="busy">Verify</button></form>
          </template>
          <div v-if="offer?.total" role="status">
            <p class="text-3xl font-bold tabular-nums text-ink">{{ money(offer.total) }}</p>
            <p v-if="offer.old_total" class="mt-1 text-sm text-ink">Your manager changed the price from {{ money(offer.old_total) }} to {{ money(offer.total) }}.</p>
            <p v-if="offer.new_date" class="mt-1 text-sm text-ink">Your manager changed the date. It will be ready by {{ dateTime(offer.new_date) }}.</p>
          </div>
          <div v-if="otp" class="flex flex-wrap gap-3">
            <FileInput v-if="!data.is_job" :busy="busy" @file="upload" />
            <button v-if="data.payment_state !== 'paid' && data.payment_state !== 'awaiting_confirmation'" type="button" class="btn btn-primary" :disabled="busy" @click="pay">Pay with M-Pesa</button>
          </div>
        </section>
      </DataState>
    </div>
  </PublicShell>
</template>
