<script setup lang="ts">
// A manager records a request for a client who has not sent one themselves. Product fields come from the backend.
const config = useResource(() => api('calculator/config/'))
const products = computed<any[]>(() => (config.data.value?.products || []).filter((p: any) => p.available !== false))
const productKey = ref('')
const product = computed(() => products.value.find(p => p.key === productKey.value))
const inputs = reactive<Record<string, any>>({})
const client = reactive({ name: '', phone: '', email: '', company: '', contact_permitted: false })
const notes = ref('')
const invite = ref<{ token: string; id: number } | null>(null)
const { busy, run } = useAction()

watch(products, list => { if (!productKey.value) productKey.value = list[0]?.key || '' })
watch(productKey, () => {
  for (const key of Object.keys(inputs)) delete inputs[key]
  Object.assign(inputs, product.value?.defaults || {})
})

async function submit() {
  const details: Record<string, any> = { product_type: productKey.value }
  for (const [key, value] of Object.entries(inputs)) if (value !== '' && value !== null && value !== undefined) details[key] = value
  const result = await run(() => api('client-portal/manager/quote-requests/', { method: 'POST', body: { ...client, notes: notes.value, details } }), 'Request created. Price it next.')
  if (!result) return
  // The invite token is only returned here, so show it before leaving the page.
  if (result.invite?.claim_token) invite.value = { token: result.invite.claim_token, id: result.quote_request_id }
  else await navigateTo(`/manager/quotes/${result.quote_request_id}`)
}
</script>
<template>
  <AppShell>
    <PageHeader back="/manager/quotes" title="New request for a client" />
    <section v-if="invite" class="app-surface max-w-2xl space-y-3 p-5">
      <h2 class="font-bold text-ink">Request created</h2>
      <p class="text-sm text-muted">This client has no Printy account. Copy their invite link now: it is not shown again.</p>
      <NuxtLink :to="`/client-invite?token=${invite.token}`" class="block break-all text-sm text-action underline">/client-invite?token={{ invite.token }}</NuxtLink>
      <NuxtLink :to="`/manager/quotes/${invite.id}`" class="btn btn-primary">Price this request</NuxtLink>
    </section>
    <DataState v-else :loading="config.loading.value" :error="config.error.value" :empty="!products.length" empty-text="No printing services are available right now." @retry="config.reload">
      <form class="max-w-2xl space-y-5" @submit.prevent="submit">
        <section class="app-surface space-y-4 p-5">
          <h2 class="font-bold text-ink">Client</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <div><label class="label" for="c-name">Name</label><input id="c-name" v-model="client.name" class="field" required></div>
            <div><label class="label" for="c-phone">Phone</label><input id="c-phone" v-model="client.phone" class="field" inputmode="tel" placeholder="07XX XXX XXX" required></div>
            <div><label class="label" for="c-email">Email (optional)</label><input id="c-email" v-model="client.email" type="email" class="field"></div>
            <div><label class="label" for="c-company">Company (optional)</label><input id="c-company" v-model="client.company" class="field"></div>
          </div>
          <label class="flex items-start gap-2 text-sm text-ink"><input v-model="client.contact_permitted" type="checkbox" class="mt-0.5 h-4 w-4 accent-[#e54725]" required>The client has agreed that Printy may contact them.</label>
        </section>
        <section class="app-surface space-y-4 p-5">
          <h2 class="font-bold text-ink">Job</h2>
          <div><label class="label" for="c-product">Product</label><select id="c-product" v-model="productKey" class="field"><option v-for="p in products" :key="p.key" :value="p.key">{{ p.label }}</option></select></div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div v-for="field in product?.fields || []" :key="field.key">
              <label class="label" :for="`f-${field.key}`">{{ field.label }}</label>
              <select v-if="field.type === 'select' || field.options" :id="`f-${field.key}`" v-model="inputs[field.key]" class="field">
                <option v-if="!field.required" :value="undefined">No preference</option>
                <option v-for="o in field.options" :key="String(o.value)" :value="o.value">{{ o.label }}</option>
              </select>
              <input v-else-if="field.type === 'boolean' || field.type === 'checkbox'" :id="`f-${field.key}`" v-model="inputs[field.key]" type="checkbox" class="h-5 w-5 accent-[#e54725]">
              <input v-else-if="field.type === 'number'" :id="`f-${field.key}`" v-model.number="inputs[field.key]" type="number" min="1" class="field" :required="field.required">
              <input v-else :id="`f-${field.key}`" v-model="inputs[field.key]" class="field" :required="field.required">
            </div>
          </div>
          <div><label class="label" for="c-notes">Notes</label><textarea id="c-notes" v-model="notes" rows="3" class="field" /></div>
        </section>
        <button class="btn btn-primary" :disabled="busy || !productKey">Create request</button>
      </form>
    </DataState>
  </AppShell>
</template>
