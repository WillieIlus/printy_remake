<script setup lang="ts">
const emit = defineEmits<{ resolved: [] }>()
const reasons = reactive<Record<string, string>>({})
const receipts = reactive<Record<string, string>>({})
const amounts = reactive<Record<string, string>>({})
const overrides = reactive<Record<string, string>>({})
const resolutions = reactive<Record<string, 'confirm_paid' | 'mark_failed'>>({})
const { busy, run } = useAction()
const key = (row: any) => `${row.kind}:${row.id}`
const endpoint = (row: any) => row.kind === 'mpesa_payment'
  ? `admin/mpesa-payments/${row.id}/resolve-review/`
  : `admin/payments/${row.id}/resolve-review/`
const { data, error, loading, reload } = useResource(async () => {
  const result = await api('admin/payments/needs-review/')
  for (const row of asList(result)) {
    const k = key(row)
    resolutions[k] ||= 'mark_failed'
    amounts[k] ||= row.reported_amount || row.expected_amount || ''
  }
  return result
})

async function resolve(row: any) {
  const k = key(row)
  const resolution = resolutions[k] || 'mark_failed'
  const body: Record<string, any> = { resolution, reason: reasons[k] || '' }
  if (resolution === 'confirm_paid') {
    Object.assign(body, {
      receipt_number: receipts[k] || '',
      amount: amounts[k] || '',
      override_reason: overrides[k] || '',
    })
  }
  if (await run(() => api(endpoint(row), { method: 'POST', body }), 'Payment review resolved.')) {
    await reload()
    emit('resolved')
  }
}
</script>

<template>
  <section class="app-surface mt-5 p-5">
    <h2 class="font-bold text-ink">Payments under review</h2>
    <p class="mt-1 text-sm text-muted">Check the M-Pesa statement before recording a decision. This does not send a payout.</p>
    <DataState :loading="loading" :error="error" :empty="!asList(data).length" empty-text="No payments are waiting for review." @retry="reload">
      <ul class="mt-4 space-y-4">
        <li v-for="row in asList(data)" :key="key(row)" class="rounded-lg border border-line p-4">
          <p class="font-semibold text-ink">{{ row.kind === 'payment' ? `Payment #${row.id}` : `M-Pesa payment #${row.id}` }} · {{ row.status }}</p>
          <p class="mt-1 text-sm text-muted">Expected {{ money(row.expected_amount) }} · Reported {{ money(row.reported_amount) }}</p>
          <p v-if="row.reported_receipt" class="mt-1 text-sm text-muted">Reported receipt: {{ row.reported_receipt }}</p>
          <p v-if="row.result_desc" class="mt-1 text-sm text-muted">{{ row.result_desc }}</p>
          <form class="mt-3 grid gap-2" @submit.prevent="resolve(row)">
            <label class="label" :for="`resolution-${key(row)}`">Decision</label>
            <select :id="`resolution-${key(row)}`" v-model="resolutions[key(row)]" class="field">
              <option value="mark_failed">Mark failed</option>
              <option value="confirm_paid">Confirm paid</option>
            </select>
            <label class="label" :for="`reason-${key(row)}`">Resolution reason</label>
            <input :id="`reason-${key(row)}`" v-model="reasons[key(row)]" class="field" required placeholder="What did you verify?">
            <template v-if="resolutions[key(row)] === 'confirm_paid'">
              <label class="label" :for="`receipt-${key(row)}`">M-Pesa receipt</label>
              <input :id="`receipt-${key(row)}`" v-model="receipts[key(row)]" class="field" required placeholder="Receipt number">
              <label class="label" :for="`amount-${key(row)}`">Confirmed amount</label>
              <input :id="`amount-${key(row)}`" v-model="amounts[key(row)]" class="field" type="number" min="0" step="0.01" required>
              <label class="label" :for="`override-${key(row)}`">Override reason (only for an explained amount difference)</label>
              <input :id="`override-${key(row)}`" v-model="overrides[key(row)]" class="field" placeholder="Required only when the amount differs">
            </template>
            <button class="btn btn-primary mt-1" :disabled="busy || !reasons[key(row)] || (resolutions[key(row)] === 'confirm_paid' && (!receipts[key(row)] || !amounts[key(row)]))">Save decision</button>
          </form>
        </li>
      </ul>
    </DataState>
  </section>
</template>
