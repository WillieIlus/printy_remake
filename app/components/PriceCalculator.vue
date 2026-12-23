<script setup lang="ts">
// Every field, price and manager on this screen comes from the backend. Nothing is priced in the browser.
import { ArrowRight } from 'lucide-vue-next'
const DRAFT_KEY = 'printy-quote-draft'
const route = useRoute()
const auth = useAuth()
const toast = useToast()

const config = useResource(() => api('calculator/config/'))
const products = computed<any[]>(() => config.data.value?.products || [])
const productKey = ref('')
const product = computed(() => products.value.find(p => p.key === productKey.value))
const inputs = reactive<Record<string, any>>({})
const location = ref('')
const notes = ref('')
const artwork = ref<{ artwork_token: string; filename: string } | null>(null)
const managerId = ref<number | null>(null)
const preview = ref<any>(null)
const previewError = ref('')
const pricing = ref(false)
const managers = ref<any[]>([])
const sent = ref<any>(null)
const { busy, run } = useAction()
const uploading = useAction()
let restored: any = null
const sessionKey = ref('')

watch(products, (list) => {
  if (!list.length || productKey.value) return
  const wanted = restored?.productKey || route.query.product
  productKey.value = list.find(p => p.key === wanted && p.available !== false)?.key || list.find(p => p.available !== false)?.key || list[0].key
})
watch(productKey, () => {
  for (const key of Object.keys(inputs)) delete inputs[key]
  Object.assign(inputs, product.value?.defaults || {}, restored?.productKey === productKey.value ? restored.inputs : {})
})

function payload() {
  const out: Record<string, any> = { product_type: productKey.value }
  for (const [key, value] of Object.entries(inputs)) if (value !== '' && value !== null && value !== undefined) out[key] = value
  return out
}

let timer: ReturnType<typeof setTimeout>
let sequence = 0
watch([productKey, inputs], () => {
  clearTimeout(timer)
  if (!productKey.value) return
  timer = setTimeout(async () => {
    const current = ++sequence
    pricing.value = true
    previewError.value = ''
    try {
      const body = payload()
      const [price, list] = await Promise.all([
        api('calculator/public-preview/', { method: 'POST', body }),
        api('public/print-managers/recommended/', { query: { product_type: productKey.value, quantity: inputs.quantity } }),
      ])
      if (current !== sequence) return
      preview.value = price
      managers.value = asList(list)
      if (!managers.value.some(m => m.id === managerId.value)) managerId.value = null
    } catch (e) {
      if (current === sequence) { preview.value = null; previewError.value = errorMessage(e) }
    } finally {
      if (current === sequence) pricing.value = false
    }
  }, 450)
}, { deep: true })

onMounted(() => {
  try { restored = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null') } catch { restored = null }
  if (restored) {
    location.value = restored.location || ''
    notes.value = restored.notes || ''
    artwork.value = restored.artwork || null
    managerId.value = restored.managerId ?? null
  }
  sessionKey.value = restored?.sessionKey || crypto.randomUUID().replace(/-/g, '')
})

async function upload(file: File) {
  const form = new FormData()
  form.append('file', file)
  form.append('session_key', sessionKey.value)
  const result = await uploading.run(() => api('calculator/artwork-upload/', { method: 'POST', body: form }), 'Artwork uploaded.')
  if (result) artwork.value = result
}

async function submit() {
  if (!(Number(inputs.quantity) > 0)) return toast.show('Enter a quantity.', 'error')
  if (!auth.user.value) {
    // Keep what was typed so it is still here after signing in.
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ productKey: productKey.value, inputs: { ...inputs }, location: location.value, notes: notes.value, artwork: artwork.value, managerId: managerId.value, sessionKey: sessionKey.value }))
    return navigateTo({ path: '/auth/sign-in', query: { next: '/quote' } })
  }
  const result = await run(() => api('intake/submit/', {
    method: 'POST',
    body: {
      title: product.value?.label,
      calculator_inputs_snapshot: payload(),
      request_details_snapshot: { delivery_location: location.value, notes: notes.value },
      artwork_token: artwork.value?.artwork_token || '',
      artwork_filename: artwork.value?.filename || '',
      manager_selection_mode: managerId.value ? 'client_selected' : 'printy_auto',
      ...(managerId.value ? { selected_manager_id: managerId.value } : {}),
    },
  }))
  if (result) { sent.value = result; sessionStorage.removeItem(DRAFT_KEY) }
}
</script>
<template>
  <div>
    <PageHeader kicker="Instant price" title="Price your print job" subtitle="The estimate updates as you choose. A print manager confirms the exact quote before you pay anything." />
    <section v-if="sent" class="app-surface p-7 text-center">
      <h2 class="text-xl font-bold text-ink">Request sent</h2>
      <p class="mt-2 text-sm text-muted">{{ sent.manager_name ? `${sent.manager_name} will prepare your quote.` : 'A print manager will prepare your quote.' }}<span v-if="sent.expected_response_by"> Expect a reply by {{ dateTime(sent.expected_response_by) }}.</span></p>
      <NuxtLink to="/buyer/quotes" class="btn btn-primary mt-5">View my quotes <ArrowRight :size="15" /></NuxtLink>
    </section>
    <DataState v-else :loading="config.loading.value" :error="config.error.value" :empty="!products.length" empty-text="No printing services are available right now." @retry="config.reload">
      <form class="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]" @submit.prevent="submit">
        <div class="space-y-5">
          <section class="app-surface space-y-5 p-5 sm:p-6">
            <div>
              <span class="label">Product</span>
              <div class="grid gap-2 sm:grid-cols-3">
                <button v-for="p in products" :key="p.key" type="button" class="product-card" :aria-pressed="productKey === p.key" :disabled="p.available === false" :title="p.unavailable_reason || ''" @click="productKey = p.key">
                  <span class="product-card-name">{{ p.label }}</span>
                  <span v-if="p.available === false" class="product-card-category">Not available yet</span>
                </button>
              </div>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div v-for="field in product?.fields || []" :key="field.key">
                <label class="label" :for="`f-${field.key}`">{{ field.label }}<span v-if="!field.required" class="font-normal normal-case"> (optional)</span></label>
                <select v-if="field.type === 'select' || field.options" :id="`f-${field.key}`" v-model="inputs[field.key]" class="field">
                  <option v-if="!field.required" :value="undefined">No preference</option>
                  <option v-for="o in field.options" :key="String(o.value)" :value="o.value">{{ o.label }}</option>
                </select>
                <input v-else-if="field.type === 'boolean' || field.type === 'checkbox'" :id="`f-${field.key}`" v-model="inputs[field.key]" type="checkbox" class="h-5 w-5 accent-[#e54725]">
                <input v-else-if="field.type === 'number'" :id="`f-${field.key}`" v-model.number="inputs[field.key]" type="number" min="1" class="field" :required="field.required">
                <input v-else :id="`f-${field.key}`" v-model="inputs[field.key]" class="field" :required="field.required">
              </div>
            </div>
          </section>
          <section class="app-surface space-y-4 p-5 sm:p-6">
            <div><label class="label" for="loc">Delivery location</label><input id="loc" v-model="location" class="field" placeholder="Area and town"></div>
            <div><label class="label" for="notes">Notes for your manager</label><textarea id="notes" v-model="notes" rows="3" class="field" /></div>
            <div class="flex flex-wrap items-center gap-3">
              <FileInput :busy="uploading.busy.value" @file="upload" />
              <span class="text-xs text-muted">{{ artwork ? artwork.filename : 'You can also add artwork later.' }}</span>
            </div>
          </section>
          <section v-if="managers.length" class="app-surface p-5 sm:p-6">
            <h2 class="font-bold text-ink">Choose a print manager</h2>
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <label class="manager-card"><span class="flex items-center gap-2"><input v-model="managerId" type="radio" :value="null"><b class="text-ink">Let Printy choose</b></span><span class="mt-2 text-xs text-muted">We assign an available manager.</span></label>
              <label v-for="m in managers" :key="m.id" class="manager-card">
                <span class="flex items-center gap-2"><input v-model="managerId" type="radio" :value="m.id"><b class="text-ink">{{ m.display_name }}</b></span>
                <span class="mt-2 text-xs text-muted">{{ m.recommendation_reason }}</span>
                <span class="mt-2 text-xs text-muted">{{ [m.trust_signal?.text, m.verification_detail].filter(Boolean).join(' · ') }}</span>
              </label>
            </div>
          </section>
        </div>
        <aside class="app-surface p-5 lg:sticky lg:top-5" aria-live="polite">
          <p class="mini-label">Estimate</p>
          <p v-if="pricing" class="mt-3 text-sm text-muted">Calculating…</p>
          <p v-else-if="previewError" class="mt-3 text-sm text-danger">{{ previewError }}</p>
          <template v-else-if="preview?.can_calculate">
            <p class="mt-2 text-2xl font-bold tabular-nums text-ink">{{ preview.display_price_text || money(preview.total, preview.currency) }}</p>
            <ul v-if="preview.speed_options?.length" class="mt-3 space-y-1 text-sm">
              <li v-for="o in preview.speed_options" :key="o.key" class="flex justify-between"><span class="text-muted">{{ o.label }}</span><b class="tabular-nums text-ink">{{ money(o.total, preview.currency) }}</b></li>
            </ul>
          </template>
          <p v-else class="mt-3 text-sm text-muted">No instant estimate for this combination. Send the request and a manager will price it.</p>
          <button class="btn btn-primary btn-cta mt-5 w-full" :disabled="busy || !productKey">{{ busy ? 'Sending…' : auth.user.value ? 'Request this quote' : 'Sign in to send request' }} <ArrowRight :size="15" /></button>
          <p v-if="!auth.user.value" class="mt-2 text-center text-xs text-muted">Your choices are kept while you sign in.</p>
        </aside>
      </form>
    </DataState>
  </div>
</template>
