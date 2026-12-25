<script setup lang="ts">
import { paymentOutcome } from '../utils/payment'

// Starts an M-Pesa STK push and then reports only what the server says about the payment.
const props = defineProps<{ paymentId?: number; quoteId?: number; amount?: unknown }>()
const emit = defineEmits<{ paid: [] }>()
const phone = ref('')
const state = ref<any>(null)
const activePaymentId = ref<number | undefined>(props.paymentId)
const loading = ref(false)
const error = ref('')
const { busy, run } = useAction()
const outcome = computed(() => paymentOutcome(state.value))
let timer: ReturnType<typeof setInterval> | undefined
const stop = () => { clearInterval(timer); timer = undefined }
function startPolling(id: number) {
  if (timer) return
  let tries = 0
  timer = setInterval(() => {
    if (++tries > 40) { stop(); return }
    check(id)
  }, 3000)
}
onBeforeUnmount(stop)

async function check(id: number, notify = true) {
  try {
    const previous = state.value
    const next = await api(`payments/${id}/`)
    state.value = next
    error.value = ''
    const nextOutcome = paymentOutcome(next)
    if (nextOutcome.key === 'paid') {
      stop()
      if (notify && previous?.is_paid !== true && previous?.state !== 'paid') emit('paid')
    } else {
      const inFlight = nextOutcome.key === 'awaiting'
        || (nextOutcome.key === 'not_started' && ['pending', 'sent'].includes(next.latest_stk?.status))
      if (inFlight) startPolling(id)
      else stop()
    }
  } catch (e) {
    // A failed status read is not evidence that no debit occurred. Fail closed
    // instead of falling back to the enabled "not started" payment form.
    state.value = { status: 'unknown', state: 'unknown' }
    error.value = errorMessage(e)
    stop()
  } finally {
    loading.value = false
  }
}

async function refresh() {
  if (!activePaymentId.value) return
  loading.value = true
  await check(activePaymentId.value)
}
function refreshPage() {
  window.location.reload()
}

onMounted(() => {
  if (activePaymentId.value) {
    loading.value = true
    check(activePaymentId.value, false)
  }
})
watch(() => props.paymentId, (id) => {
  stop()
  activePaymentId.value = id
  if (!id) return
  state.value = null
  loading.value = true
  check(id, false)
})

async function pay() {
  if (busy.value || loading.value || !outcome.value.canRetry) return
  error.value = ''
  if (!PHONE_PATTERN.test(phone.value.replace(/[\s()-]/g, ''))) { error.value = 'Enter a Safaricom number, for example 0712 345 678.'; return }
  const body: Record<string, any> = { phone_number: normalisePhone(phone.value) }
  if (activePaymentId.value) body.payment_id = activePaymentId.value
  else body.quote_id = props.quoteId
  const result = await run(() => api('payments/stk-push/', { method: 'POST', body }))
  if (!result) {
    state.value = { status: 'unknown', state: 'unknown' }
    error.value = 'The payment request was not confirmed. Check the payment status before trying again.'
    return
  }
  // Never infer Paid from a successful HTTP response. Poll the payment row.
  stop()
  if (result.payment_id) {
    activePaymentId.value = result.payment_id
    state.value = { status: 'processing', state: 'awaiting_confirmation', is_terminal: false }
    startPolling(result.payment_id)
    check(result.payment_id)
  } else {
    state.value = { status: 'unknown', state: 'unknown' }
    error.value = 'The payment request was sent, but no payment status was returned. Refresh before trying again.'
  }
}
</script>

<template>
  <div class="space-y-3">
    <div v-if="state" class="rounded-lg bg-canvas p-3 text-sm text-ink" role="status" aria-live="polite">
      <p class="font-semibold" :class="outcome.tone">{{ outcome.title }}</p>
      <p class="mt-1">{{ outcome.detail }}</p>
      <p class="mt-1 text-xs text-muted">{{ outcome.nextStep }}</p>
    </div>
    <p v-if="loading && activePaymentId" class="text-sm text-muted" role="status">Checking the server payment status…</p>
    <p v-if="error" class="text-sm text-danger" role="alert">{{ error }}</p>
    <form v-if="outcome.canRetry" class="space-y-3" @submit.prevent="pay">
      <label class="label" for="mpesa-phone">M-Pesa phone number</label>
      <input id="mpesa-phone" v-model="phone" class="field" inputmode="tel" autocomplete="tel" placeholder="07XX XXX XXX" :disabled="busy || loading">
      <button class="btn btn-primary w-full" :disabled="busy || loading || !outcome.canRetry">{{ busy ? 'Sending request…' : amount ? `Pay ${money(amount)} with M-Pesa` : 'Pay with M-Pesa' }}</button>
    </form>
    <button v-else-if="activePaymentId && ['awaiting', 'unknown'].includes(outcome.key)" type="button" class="btn btn-secondary w-full" :disabled="loading" @click="refresh">Check status again</button>
    <button v-else-if="!activePaymentId && outcome.key === 'unknown'" type="button" class="btn btn-secondary w-full" @click="refreshPage">Refresh payment status</button>
  </div>
</template>
