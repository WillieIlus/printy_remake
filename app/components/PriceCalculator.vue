<script setup lang="ts">
// Every field, price and manager on this screen comes from the backend. Nothing is priced in the browser.
import { ArrowRight, BadgeCheck, Check, Upload } from 'lucide-vue-next'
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
const managerId = ref<string | null>(null)
const preview = ref<any>(null)
const previewError = ref('')
const pricing = ref(false)
const tiers = ref<Record<string, any>>({})
const sent = ref<any>(null)
const { busy, run } = useAction()
const uploading = useAction()
let restored: any = null
const sessionKey = ref('')
const speed = ref('standard')

const HINTS: Record<string, [string, string]> = {
  finished_size: ['Size', 'Finished size'], quantity: ['Quantity', 'Number of pieces'], requested_paper_category: ['Paper', 'Stock finish'],
  requested_gsm: ['Paper weight', 'GSM'], print_sides: ['Sides', 'Print sides'], color_mode: ['Colour', 'Ink'], lamination: ['Cover finish', 'Optional'], corner_rounding: ['Corners', 'Corner shape'],
}
const PRESETS = [100, 300, 500, 1000]
// Display wording only: the backend sends product names but no category text.
const CATEGORIES: Record<string, string> = {
  business_card: 'Stationery', flyer: 'Marketing print', label_sticker: 'Labels and stickers',
  letterhead: 'Office stationery', booklet: 'Bound print', large_format: 'Posters and banners',
}
const ORDER = ['finished_size', 'quantity', 'requested_paper_category', 'requested_gsm', 'color_mode', 'print_sides', 'lamination', 'corner_rounding']
const rank = (key: string) => (ORDER.indexOf(key) + 1) || ORDER.length + 1
const fields = computed<any[]>(() => [...(product.value?.fields || [])].sort((a, b) => rank(a.key) - rank(b.key)))
const quantityField = computed(() => fields.value.find(f => f.key === 'quantity'))
const optionFields = computed(() => fields.value.filter(f => f.key !== 'quantity'))
const title = (field: any) => HINTS[field.key]?.[0] || field.label
const hint = (field: any) => HINTS[field.key]?.[1] || (field.required ? '' : 'Optional')
const isToggle = (field: any) => field.type === 'boolean' || field.type === 'checkbox'
// Optional choices keep a "None" chip so they can be cleared.
const choices = (field: any) => isToggle(field)
  ? field.key === 'corner_rounding' ? [{ value: false, label: 'Square' }, { value: true, label: 'Round' }] : [{ value: false, label: 'No' }, { value: true, label: 'Yes' }]
  : [...(field.required || field.options.some((o: any) => /^(none|no )/i.test(o.label)) ? [] : [{ value: undefined, label: 'No preference' }]), ...field.options]
const selected = (field: any, value: any) => isToggle(field) ? Boolean(inputs[field.key]) === value : (inputs[field.key] ?? undefined) === value
function step(key: string, by: number) { inputs[key] = Math.max(1, (Number(inputs[key]) || 0) + by) }

const speeds = computed<any[]>(() => (preview.value?.can_calculate && preview.value.speed_options) || [])
const chosenSpeed = computed(() => speeds.value.find(o => o.key === speed.value) || speeds.value[0])
const price = computed(() => chosenSpeed.value ? money(chosenSpeed.value.total, preview.value.currency)
  : preview.value?.can_calculate ? preview.value.display_price_text || money(preview.value.total, preview.value.currency) : '')
const speedNote = (o: any) => Number(o.surcharge_percent) ? `+${Number(o.surcharge_percent)}% on standard` : 'Standard turnaround'
const ready = (o: any) => tiers.value[o?.key]?.managers?.[0]?.ready_label || ''

const shown = computed<any[]>(() => (tiers.value[chosenSpeed.value?.key || 'standard']?.managers || []).slice(0, 3))
// A choice that cannot meet the newly picked speed is dropped rather than sent silently.
watch(shown, (list) => { if (list.length && !list.some(m => m.public_id === managerId.value)) managerId.value = null })
const initials = (name: string) => name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
const firstName = (name: string) => name.split(/\s+/)[0]
const record = (m: any) => [m.on_time_pct != null ? `${Math.round(m.on_time_pct)}% on time` : '', m.completed_jobs ? `${m.completed_jobs} job${m.completed_jobs === 1 ? '' : 's'}` : 'New on Printy'].filter(Boolean).join(' · ')
const availability = (m: any) => m.availability?.label || words(m.availability?.status)
const pick = (id: string) => { managerId.value = managerId.value === id ? null : id }

watch(products, (list) => {
  if (!list.length || productKey.value) return
  // A product picked on /products wins over an unsent draft.
  const wanted = matchProduct(list, route.query.product) || matchProduct(list, restored?.productKey)
  productKey.value = wanted?.key || list.find(p => p.available !== false)?.key || list[0].key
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
        api('public/recommended-managers/', { method: 'POST', body }).catch(() => null),
      ])
      if (current !== sequence) return
      preview.value = price
      tiers.value = list?.tiers || {}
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
    speed.value = restored.speed || 'standard'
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

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.files?.[0]) upload(input.files[0])
  input.value = ''
}

async function submit() {
  if (!(Number(inputs.quantity) > 0)) return toast.show('Enter a quantity.', 'error')
  if (!auth.user.value) {
    // Keep what was typed so it is still here after signing in.
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ productKey: productKey.value, inputs: { ...inputs }, location: location.value, notes: notes.value, artwork: artwork.value, managerId: managerId.value, speed: speed.value, sessionKey: sessionKey.value }))
    return navigateTo({ path: '/auth/sign-in', query: { next: '/quote' } })
  }
  const result = await run(() => api('intake/submit/', {
    method: 'POST',
    body: {
      title: product.value?.label,
      calculator_inputs_snapshot: payload(),
      request_details_snapshot: { delivery_location: location.value, notes: notes.value, ...(chosenSpeed.value ? { speed: chosenSpeed.value.key } : {}) },
      artwork_token: artwork.value?.artwork_token || '',
      artwork_filename: artwork.value?.filename || '',
      manager_selection_mode: managerId.value ? 'client_selected' : 'printy_auto',
      ...(managerId.value ? { selected_manager_public_id: managerId.value } : {}),
    },
  }))
  if (result) { sent.value = result; sessionStorage.removeItem(DRAFT_KEY) }
}
</script>
<template>
  <div class="calc">
    <section class="calc-head">
      <div>
        <p class="eyebrow">Instant price</p>
        <h1>Plan your print job</h1>
        <p class="calc-sub">Tell us what you need and see a live price in seconds. No signup to start — your manager confirms the final quote.</p>
      </div>
      <span class="head-chip">Server-priced preview</span>
    </section>

    <section v-if="sent" class="console-card" style="padding: 32px; text-align: center">
      <h2>Request sent</h2>
      <p class="calc-sub" style="margin-inline: auto">{{ sent.manager_name ? `${sent.manager_name} will prepare your quote.` : 'A print manager will prepare your quote.' }}<span v-if="sent.expected_response_by"> Expect a reply by {{ dateTime(sent.expected_response_by) }}.</span></p>
      <NuxtLink to="/buyer/quotes" class="btn primary cta" style="width: auto; margin-top: 18px">View my quotes <ArrowRight :size="15" /></NuxtLink>
    </section>

    <DataState v-else :loading="config.loading.value" :error="config.error.value" :empty="!products.length" empty-text="No printing services are available right now." @retry="config.reload">
      <form @submit.prevent="submit">
        <div class="calc-grid">
          <section class="console-card" aria-labelledby="job-details-title">
            <div class="console-lip">
              <div><p class="eyebrow" style="margin-bottom: 4px">Job details</p><h2 id="job-details-title">Build your print job</h2></div>
              <span class="corner-ribbon">Estimate</span>
            </div>
            <div class="console-tray">
              <div class="field-card">
                <div class="field-head"><p class="field-label">Product</p><p class="field-hint">Estimated buyer prices</p></div>
                <div class="product-grid" role="group" aria-label="Product">
                  <button v-for="p in products" :key="p.key" type="button" class="product-card" :class="{ 'is-selected': productKey === p.key }" :aria-pressed="productKey === p.key" :disabled="p.available === false" :title="p.unavailable_reason || undefined" @click="productKey = p.key">
                    <span class="product-card-name">{{ p.label }}</span>
                    <span class="product-card-category">{{ p.available === false ? 'Not available yet' : CATEGORIES[p.key] || 'Print' }}</span>
                  </button>
                </div>
              </div>

              <div class="field-card split">
                <div v-if="quantityField">
                  <div class="field-head"><p class="field-label">Quantity</p><p class="field-hint">Number of pieces</p></div>
                  <div class="qty-row">
                    <div class="chip-row" role="group" aria-label="Quantity presets">
                      <button v-for="n in PRESETS" :key="n" type="button" class="chip" :class="{ 'is-selected': inputs.quantity === n }" :aria-pressed="inputs.quantity === n" @click="inputs.quantity = n">{{ n.toLocaleString('en-KE') }}</button>
                    </div>
                    <div class="quantity-field">
                      <button type="button" class="qty-key" aria-label="Decrease quantity" :disabled="!(Number(inputs.quantity) > 1)" @click="step('quantity', -50)">−</button>
                      <input v-model.number="inputs.quantity" class="qty-input" type="number" min="1" aria-label="Custom quantity" required>
                      <button type="button" class="qty-key" aria-label="Increase quantity" @click="step('quantity', 50)">+</button>
                    </div>
                  </div>
                </div>
                <div>
                  <div class="field-head"><p class="field-label"><label for="calc-location">Delivery / collection location</label></p><p class="field-hint">Optional</p></div>
                  <input id="calc-location" v-model="location" class="well-input" type="text" placeholder="e.g. Westlands, weekday morning">
                </div>
              </div>

              <div v-for="field in optionFields" :key="field.key" class="field-card">
                <div class="field-head"><p class="field-label">{{ title(field) }}</p><p class="field-hint">{{ hint(field) }}</p></div>
                <div v-if="field.options || isToggle(field)" class="chip-row" role="group" :aria-label="field.label">
                  <button v-for="o in choices(field)" :key="String(o.value)" type="button" class="chip" :class="{ 'is-selected': selected(field, o.value) }" :aria-pressed="selected(field, o.value)" @click="inputs[field.key] = o.value">{{ o.label }}</button>
                </div>
                <input v-else-if="field.type === 'number'" v-model.number="inputs[field.key]" type="number" min="1" class="well-input" :aria-label="field.label" :placeholder="field.required ? '' : 'Optional'" :required="field.required">
                <input v-else v-model="inputs[field.key]" class="well-input" :aria-label="field.label" :required="field.required">
              </div>

              <div class="field-card">
                <div class="field-head"><p class="field-label">Artwork</p><p class="field-hint">Optional for an estimate</p></div>
                <div class="upload-well">
                  <div class="upload-copy">
                    <p class="upload-title">{{ artwork ? artwork.filename : 'Have artwork ready?' }}</p>
                    <p class="upload-note">PDF, AI, PNG or JPG — print-ready files preferred.</p>
                  </div>
                  <label class="upload-button">
                    <Upload :size="14" />{{ uploading.busy.value ? 'Uploading…' : artwork ? 'Replace file' : 'Upload artwork' }}
                    <input type="file" class="sr-only" accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.ai,.eps,.psd" :disabled="uploading.busy.value" @change="onFile">
                  </label>
                </div>
              </div>

              <div class="field-card">
                <div class="field-head"><p class="field-label">Note for your manager</p><p class="field-hint">Optional</p></div>
                <input v-model="notes" class="well-input" type="text" placeholder="Anything else your manager should know" aria-label="Notes for your manager">
              </div>
            </div>
          </section>

          <aside class="estimate-column">
            <section class="price-panel" aria-label="Estimated buyer price" aria-live="polite">
              <div class="price-top"><p class="price-top-label">Estimated buyer price</p></div>
              <span class="corner-ribbon">Live</span>
              <p class="price-value">{{ pricing ? '…' : price || '—' }}</p>
              <p v-if="previewError" class="price-sub">{{ previewError }}</p>
              <p v-else-if="chosenSpeed" class="price-sub">{{ words(chosenSpeed.key) }} speed<template v-if="ready(chosenSpeed)"> · {{ ready(chosenSpeed) }}</template></p>
              <p v-else-if="!pricing && preview && !price" class="price-sub">No instant estimate for this combination. A manager will price it.</p>
              <p class="price-note">Your manager confirms the final price. No payment now.</p>
            </section>

            <section v-if="speeds.length" class="speed-section" aria-labelledby="speed-heading">
              <h3 id="speed-heading">Same job. <span>Pick how fast.</span></h3>
              <div class="speed-grid" role="group" aria-labelledby="speed-heading">
                <button v-for="o in speeds" :key="o.key" type="button" class="speed-card" :class="{ 'is-selected': chosenSpeed?.key === o.key }" :aria-pressed="chosenSpeed?.key === o.key" @click="speed = o.key">
                  <span class="corner-tab">Selected</span>
                  <span class="speed-label">Speed <strong>{{ words(o.key) }}</strong></span>
                  <span class="speed-price">{{ money(o.total, preview.currency) }}</span>
                  <span v-if="ready(o)" class="speed-ready">{{ ready(o) }}</span>
                  <span class="speed-note">Estimated · {{ speedNote(o) }}</span>
                </button>
              </div>
              <p class="micro">Price and date are locked once you accept and pay. Estimates can move if you change the artwork or job.</p>
            </section>

            <button class="btn primary cta" :disabled="busy || !productKey">{{ busy ? 'Sending…' : auth.user.value ? 'Continue with this price' : 'Sign in to continue' }} <ArrowRight :size="15" /></button>
            <p class="micro center">You only pay after you accept the quote</p>
          </aside>
        </div>

        <section v-if="shown.length" class="managers" aria-labelledby="managers-heading">
          <div class="managers-head">
            <div>
              <p class="eyebrow">Verified managers</p>
              <h2 id="managers-heading">Managers who can handle this job</h2>
              <p class="calc-sub" style="margin-top: 6px">Based on your spec and speed. The orange corner tab marks the recommended manager.</p>
            </div>
            <span class="head-chip"><span class="pulse-dot" />Live availability</span>
          </div>
          <div class="manager-grid" :class="{ solo: shown.length === 1 }">
            <article v-for="m in shown.slice(0, 1)" :key="m.public_id" class="manager-card big" :class="{ 'is-chosen': managerId === m.public_id }">
              <span class="corner-ribbon">Recommended</span>
              <span v-if="managerId === m.public_id" class="your-stamp">Your manager</span>
              <div class="manager-top">
                <span class="avatar" aria-hidden="true"><img v-if="m.photo_url" :src="fileUrl(m.photo_url)" alt="" style="width: 100%; height: 100%; border-radius: inherit; object-fit: cover"><template v-else>{{ initials(m.display_name) }}</template></span>
                <div class="who">
                  <p class="manager-name">{{ m.display_name }}</p>
                  <div class="trust-row">
                    <span v-if="m.verified" class="verified"><BadgeCheck :size="13" />Verified</span>
                    <span class="on-time">{{ record(m) }}</span>
                  </div>
                  <span v-if="availability(m)" class="availability"><span class="pulse-dot" :class="{ busy: m.availability?.status !== 'available_now' }" />{{ availability(m) }}</span>
                </div>
              </div>
              <div class="manager-divider">
                <div>
                  <p class="eyebrow" style="margin-bottom: 3px">{{ words(chosenSpeed?.key || 'standard') }} speed</p>
                  <p v-if="m.ready_label" class="manager-ready">{{ m.ready_label }}</p>
                </div>
                <div v-if="m.price" style="text-align: right">
                  <p class="manager-price">{{ money(m.price.total, m.price.currency) }}</p>
                  <p class="manager-note">Estimated buyer price</p>
                </div>
              </div>
              <div class="manager-actions">
                <button type="button" class="btn primary" :aria-pressed="managerId === m.public_id" @click="pick(m.public_id)"><Check :size="16" />{{ managerId === m.public_id ? `${firstName(m.display_name)} chosen` : `Choose ${firstName(m.display_name)}` }}</button>
              </div>
            </article>

            <div v-if="shown.length > 1" class="smalls" :class="{ one: shown.length === 2 }">
              <article v-for="m in shown.slice(1)" :key="m.public_id" class="manager-card small" :class="{ 'is-chosen': managerId === m.public_id }">
                <div class="manager-top">
                  <span class="avatar" aria-hidden="true"><img v-if="m.photo_url" :src="fileUrl(m.photo_url)" alt="" style="width: 100%; height: 100%; border-radius: inherit; object-fit: cover"><template v-else>{{ initials(m.display_name) }}</template></span>
                  <div class="who">
                    <p class="manager-name">{{ m.display_name }}</p>
                    <div class="trust-row">
                      <span v-if="m.verified" class="verified"><BadgeCheck :size="12" />Verified</span>
                      <span class="on-time">{{ record(m) }}</span>
                    </div>
                  </div>
                </div>
                <div class="manager-divider">
                  <div>
                    <p v-if="m.ready_label" class="manager-ready">{{ m.ready_label }}</p>
                    <span v-if="availability(m)" class="availability" style="margin-top: 6px; font-size: 11px"><span class="pulse-dot" :class="{ busy: m.availability?.status !== 'available_now' }" />{{ availability(m) }}</span>
                  </div>
                  <div v-if="m.price" style="text-align: right">
                    <p class="manager-price">{{ money(m.price.total, m.price.currency) }}</p>
                    <p class="manager-note">Estimated buyer price</p>
                  </div>
                </div>
                <div class="manager-actions"><button type="button" class="btn outline" :aria-pressed="managerId === m.public_id" @click="pick(m.public_id)">{{ managerId === m.public_id ? `${firstName(m.display_name)} chosen` : `Choose ${firstName(m.display_name)}` }}</button></div>
              </article>
            </div>
          </div>
          <p class="footnote"><Check :size="16" />Not a marketplace. Your manager runs production for you.</p>
        </section>
      </form>
    </DataState>
  </div>
</template>

<style scoped src="~/assets/css/calculator.css"></style>
<style src="~/assets/css/calculator-fonts.css"></style>
