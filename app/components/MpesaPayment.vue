<script setup lang="ts">
// Starts an M-Pesa STK push and then reports only what the server says about the payment.
const props = defineProps<{ paymentId?: number; quoteId?: number; amount?: unknown }>()
const emit = defineEmits<{ paid: [] }>()
const phone = ref('')
const state = ref<any>(null)
const error = ref('')
const { busy, run } = useAction()
let timer: ReturnType<typeof setInterval> | undefined
const stop = () => { clearInterval(timer); timer = undefined }
onBeforeUnmount(stop)

async function check(id: number) {
  try {
    state.value = await api(`payments/${id}/`)
    if (state.value.is_paid) { stop(); emit('paid') }
    else if (state.value.is_terminal) stop()
  } catch (e) { error.value = errorMessage(e); stop() }
}

async function pay() {
  error.value = ''
  if (!PHONE_PATTERN.test(phone.value.replace(/[\s()-]/g, ''))) { error.value = 'Enter a Safaricom number, for example 0712 345 678.'; return }
  const body: Record<string, any> = { phone_number: normalisePhone(phone.value) }
  if (props.paymentId) body.payment_id = props.paymentId
  else body.quote_id = props.quoteId
  const result = await run(() => api('payments/stk-push/', { method: 'POST', body }))
  if (!result) return
  state.value = { state_label: 'Check your phone and enter your M-Pesa PIN', is_terminal: false }
  stop()
  let tries = 0
  timer = setInterval(() => { if (++tries > 40) stop(); else check(result.payment_id) }, 3000)
}
</script>
<template>
  <form class="space-y-3" @submit.prevent="pay">
    <label class="label" for="mpesa-phone">M-Pesa phone number</label>
    <input id="mpesa-phone" v-model="phone" class="field" inputmode="tel" autocomplete="tel" placeholder="07XX XXX XXX">
    <p v-if="error" class="text-sm text-danger" role="alert">{{ error }}</p>
    <p v-if="state" class="rounded-lg bg-canvas p-3 text-sm text-ink" role="status">{{ state.state_label }}<span v-if="state.mpesa_receipt_number"> · Receipt {{ state.mpesa_receipt_number }}</span></p>
    <button class="btn btn-primary w-full" :disabled="busy">{{ busy ? 'Sending request…' : amount ? `Pay ${money(amount)} with M-Pesa` : 'Pay with M-Pesa' }}</button>
  </form>
</template>
