<script setup lang="ts">
import { ArrowLeft, ArrowRight, FileText, Info } from 'lucide-vue-next'
import {
  estimateIndicative,
  estimateForManagers,
  formatKes,
  pageOfManagers,
  recommendedManagerId,
  refreshManagers,
  refreshButtonMode,
  INITIAL_REFRESH_STATE,
  type CalculatorRateCard,
  type EstimateSides,
  type RefreshState,
} from '~/services/mock/calculator'
import mockData from '~/data/mock-data.json'

const rates = mockData.calculatorRates as CalculatorRateCard
const store = usePrototypeStore()
const quotesStore = useQuotesStore()

const genericSizes = [
  { id: 'a5', label: 'A5' },
  { id: 'a4', label: 'A4' },
  { id: 'a3', label: 'A3' },
  { id: '90x55', label: '90 × 55 mm' },
  { id: 'custom', label: 'Custom (confirm with manager)' },
]
const paperOptions = [
  ...rates.papers.map(p => ({ id: p.id, label: p.label })),
  { id: 'not-sure', label: 'Not sure — please advise' },
]
const sidesOptions: { id: EstimateSides; label: string }[] = [
  { id: 'single', label: 'One side' },
  { id: 'double', label: 'Both sides' },
]

// publicMode: the calculator opened from the homepage or a product page. Anyone may configure and see the estimate.
// Only a signed-in buyer submits directly; an anonymous visitor saves a pending request and verifies their email.
const props = withDefaults(defineProps<{ publicMode?: boolean; initialProductId?: string }>(), { publicMode: false, initialProductId: '' })
const productId = ref(props.initialProductId && store.data.products.some(p => p.id === props.initialProductId) ? props.initialProductId : 'product-1')
const quantity = ref(500)
const location = ref('Westlands, Nairobi')
const notes = ref('')
const identityName = ref('')
const identityEmail = ref('')
const identityPhone = ref('')
const pendingLink = ref<{ pendingId: string; token: string; email: string } | null>(null)
const isAnonymous = computed(() => props.publicMode && store.role !== 'buyer')
const sizeLabel = computed(() => sizeOptions.value.find(s => s.id === sizeId.value)?.label ?? sizeId.value)
const paperLabel = computed(() => paperOptions.find(p => p.id === paperId.value)?.label ?? '')
const sidesLabel = computed(() => sidesOptions.find(s => s.id === sides.value)?.label ?? '')
const managerName = computed(() => store.data.managers.find(m => m.id === selectedManagerId.value)?.name ?? '')

function openSimulatedLink() {
  if (pendingLink.value) navigateTo(`/auth/verify?token=${encodeURIComponent(pendingLink.value.token)}`)
}
function resendLink() {
  if (!pendingLink.value) return
  const next = store.resendVerificationLink(pendingLink.value.pendingId)
  if (next) pendingLink.value = { ...pendingLink.value, token: next.token, email: next.email }
}
const sizeId = ref('')
// Quantity presets set the same ref the input uses. The stepper moves by 50 and stays within 1 to 100,000.
const quantityPresets = [100, 250, 500, 1000]
function stepQuantity(delta: number) {
  const next = Math.min(100000, Math.max(1, (Number(quantity.value) || 0) + delta))
  quantity.value = next
  clear('quantity')
}
function setQuantity(value: number) {
  quantity.value = value
  clear('quantity')
}
const paperId = ref('350gsm_matte_art_card')
const sides = ref<EstimateSides>('single')
const error = ref('')

// Manager selection: a pool of all managers, three shown at a time.
const managerPool = computed(() => store.data.managers.map(m => m.id))
const refreshState = ref<RefreshState>({ ...INITIAL_REFRESH_STATE })
const managerChoice = ref<string | null>(null)
const refreshMode = computed(() => refreshButtonMode(refreshState.value))
const refreshLabel = computed(() => (refreshMode.value === 'refresh' ? 'Refresh managers' : 'Let Printy choose for you'))

function sizesFor(id: string) {
  const priced = rates.products[id]?.sizes
  return priced ? priced.map(s => ({ id: s.id, label: s.label })) : genericSizes
}
function defaultSizeFor(id: string) {
  return sizesFor(id)[0]?.id ?? 'a5'
}
sizeId.value = defaultSizeFor(productId.value)

const sizeOptions = computed(() => sizesFor(productId.value))
const selectedProduct = computed(() => store.data.products.find(p => p.id === productId.value))
const pricedHere = computed(() => Boolean(rates.products[productId.value]))

// Product switch: reset size to this product's options so no stale choice survives.
watch(productId, id => {
  sizeId.value = defaultSizeFor(id)
  error.value = ''
})

const estimateInput = computed(() => ({
    productId: productId.value,
    sizeId: sizeId.value,
    paperId: paperId.value,
    sides: sides.value,
    quantity: Number(quantity.value),
  }))

const estimate = computed(() => estimateIndicative(rates, estimateInput.value))
const managerEstimate = computed(() => estimateForManagers(rates, estimateInput.value, managerPool.value))

const visibleIds = computed(() => pageOfManagers(managerPool.value, refreshState.value.offset))
const visibleCards = computed(() => {
  const est = managerEstimate.value
  return visibleIds.value.map(id => {
    const manager = store.data.managers.find(m => m.id === id)
    const priced = est.status === 'estimate' ? est.managers.find(m => m.managerId === id) : undefined
    return {
      id,
      name: manager?.name ?? id,
      initials: manager?.initials ?? '',
      description: manager?.description ?? '',
      serviceArea: manager?.serviceArea ?? '',
      availability: manager?.availability ?? '',
      total: priced?.total ?? null,
      unitPrice: priced?.unitPrice ?? null,
    }
  })
})
const recommendedId = computed(() => {
  const est = managerEstimate.value
  if (est.status !== 'estimate') return visibleIds.value[0] ?? null
  const visiblePriced = visibleCards.value.filter(c => c.total !== null).map(c => ({ managerId: c.id, total: c.total as number, unitPrice: c.unitPrice as number }))
  return recommendedManagerId(visiblePriced, est.range.median) ?? visibleIds.value[0] ?? null
})
// Recommended manager first; the other two follow in pool order.
const orderedCards = computed(() => [...visibleCards.value].sort((a, b) => Number(b.id === recommendedId.value) - Number(a.id === recommendedId.value)))

const recommendedCards = computed(() => orderedCards.value.filter(c => c.id === recommendedId.value))
const otherCards = computed(() => orderedCards.value.filter(c => c.id !== recommendedId.value))

// Choice defaults to the recommended manager unless the buyer picked a visible one.
const selectedManagerId = computed(() =>
  managerChoice.value && visibleIds.value.includes(managerChoice.value) ? managerChoice.value : recommendedId.value,
)

function onManagerButton() {
  error.value = ''
  if (refreshMode.value === 'refresh') {
    refreshState.value = refreshManagers(refreshState.value)
    managerChoice.value = null
    return
  }
  managerChoice.value = recommendedId.value
}

const { errors, validate, clear } = useFieldValidation<{ quantity: string; location: string; notes: string }>({
  quantity: value => (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 100000 ? 'Enter a whole number from 1 to 100,000.' : ''),
  location: value => (value.trim().length < 3 ? 'Enter a delivery or collection area.' : value.length > 160 ? 'Location must be 160 characters or fewer.' : ''),
  notes: value => (value.length > 600 ? 'Keep notes to 600 characters or fewer.' : ''),
})

function submit() {
  error.value = ''
  if (!validate({ quantity: String(quantity.value), location: location.value, notes: notes.value })) {
    error.value = 'Review the highlighted fields.'
    return
  }
  if (!selectedManagerId.value) {
    error.value = 'Choose a manager, or let Printy choose for you.'
    return
  }
  const est = estimate.value
  const specifications: Record<string, string> = {
    size: sizeOptions.value.find(s => s.id === sizeId.value)?.label ?? sizeId.value,
    stock: paperOptions.find(p => p.id === paperId.value)?.label ?? paperId.value,
    colour: 'Full colour',
    sides: sidesOptions.find(s => s.id === sides.value)?.label ?? sides.value,
    finishing: 'Not specified — manager to advise',
  }
  if (est.status === 'estimate') {
    specifications.indicativeEstimate = `${formatKes(est.total)} for ${est.quantity} pieces, indicative only (not a quote)`
  }
  const payload = {
    productId: productId.value,
    quantity: Number(quantity.value),
    managerId: selectedManagerId.value,
    deliveryLocation: location.value,
    notes: notes.value,
    specifications,
  }
  if (isAnonymous.value) {
    const started = store.startPublicQuoteRequest(payload, { name: identityName.value, email: identityEmail.value, phone: identityPhone.value })
    if (started) pendingLink.value = started
    return
  }
  const id = quotesStore.createRequest(payload)
  if (id) navigateTo(`/buyer/jobs/${id}`)
}
</script>

<template>
  <div class="mx-auto max-w-[1040px]">
    <NuxtLink :to="publicMode ? '/' : '/buyer'" class="inline-flex items-center gap-2 text-xs font-semibold text-muted hover:text-ink">
      <ArrowLeft :size="14" /> {{ publicMode ? 'Back to Printy' : 'Back to workspace' }}
    </NuxtLink>

    <div class="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section>
        <p class="kicker">New print request</p>
        <h1 class="page-title mt-2">Tell us what you need printed.</h1>
        <p class="page-subtitle">
          Your selected manager will review your brief and prepare a customer-facing quotation. Nothing is assigned automatically.
        </p>

        <form v-if="!pendingLink" class="app-surface mt-6 space-y-5 p-5 sm:p-7" novalidate @submit.prevent="submit">
          <div>
            <p class="label" id="product-label">What would you like printed?</p>
            <div class="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-2 lg:grid-cols-3" role="group" aria-labelledby="product-label">
              <button
                v-for="product in store.data.products"
                :key="product.id"
                type="button"
                class="product-card"
                :class="{ 'is-selected': productId === product.id }"
                :aria-pressed="productId === product.id"
                :disabled="store.busy"
                :data-testid="`product-${product.id}`"
                @click="productId = product.id"
              >
                <span class="product-card-name">{{ product.name }}</span>
                <span class="product-card-category">{{ product.category }}</span>
              </button>
            </div>
            <p class="mt-2 text-xs text-muted">{{ selectedProduct?.description }}</p>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="label" for="quantity">Quantity</label>
              <div class="qty-row">
                <div class="chip-row" role="group" aria-label="Quantity presets">
                  <button
                    v-for="preset in quantityPresets"
                    :key="preset"
                    type="button"
                    class="chip"
                    :class="{ 'is-selected': Number(quantity) === preset }"
                    :aria-pressed="Number(quantity) === preset"
                    :disabled="store.busy"
                    :data-testid="`quantity-${preset}`"
                    @click="setQuantity(preset)"
                  >{{ preset.toLocaleString('en-KE') }}</button>
                </div>
                <div class="quantity-field">
                  <button type="button" class="qty-key" aria-label="Decrease quantity" data-testid="qty-minus" :disabled="store.busy" @click="stepQuantity(-50)">−</button>
                  <input
                    id="quantity"
                    v-model.number="quantity"
                    type="number"
                    min="1"
                    max="100000"
                    step="50"
                    class="qty-input"
                    :aria-invalid="!!errors.quantity"
                    aria-describedby="quantity-help"
                    required
                    :disabled="store.busy"
                    @blur="validate({ quantity: String(quantity), location, notes })"
                    @input="clear('quantity')"
                  />
                  <button type="button" class="qty-key" aria-label="Increase quantity" data-testid="qty-plus" :disabled="store.busy" @click="stepQuantity(50)">+</button>
                </div>
              </div>
              <FieldHint id="quantity-help" :hint="errors.quantity ? '' : 'Approximate number of pieces.'" :error="errors.quantity" />
            </div>
            <div>
              <label class="label" for="location">Delivery or collection location</label>
              <input
                id="location"
                v-model="location"
                class="field"
                :aria-invalid="!!errors.location"
                aria-describedby="location-help"
                required
                maxlength="160"
                placeholder="e.g. Kilimani, Nairobi"
                @blur="validate({ quantity: String(quantity), location, notes })"
                @input="clear('location')"
              />
              <FieldHint id="location-help" :error="errors.location" />
            </div>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <p class="label" id="size-label">Size</p>
              <div class="mt-1 chip-row" role="group" aria-labelledby="size-label">
                <button
                  v-for="size in sizeOptions"
                  :key="size.id"
                  type="button"
                  class="chip"
                  :class="{ 'is-selected': sizeId === size.id }"
                  :aria-pressed="sizeId === size.id"
                  :disabled="store.busy"
                  :data-testid="`size-${size.id}`"
                  @click="sizeId = size.id"
                >{{ size.label }}</button>
              </div>
            </div>
            <div>
              <p class="label" id="paper-label">Preferred paper</p>
              <div class="mt-1 chip-row" role="group" aria-labelledby="paper-label">
                <button
                  v-for="paper in paperOptions"
                  :key="paper.id"
                  type="button"
                  class="chip"
                  :class="{ 'is-selected': paperId === paper.id }"
                  :aria-pressed="paperId === paper.id"
                  :disabled="store.busy"
                  :data-testid="`paper-${paper.id}`"
                  @click="paperId = paper.id"
                >{{ paper.label }}</button>
              </div>
            </div>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <p class="label" id="sides-label">Printing sides</p>
              <div class="mt-1 chip-row" role="group" aria-labelledby="sides-label">
                <button
                  v-for="option in sidesOptions"
                  :key="option.id"
                  type="button"
                  class="chip"
                  :class="{ 'is-selected': sides === option.id }"
                  :aria-pressed="sides === option.id"
                  :disabled="store.busy"
                  :data-testid="`sides-${option.id}`"
                  @click="sides = option.id"
                >{{ option.label }}</button>
              </div>
            </div>
            <div>
              <p class="label">Colour</p>
              <p class="rounded-lg border border-line px-3 py-2.5 text-sm text-ink">Full colour</p>
              <p class="mt-1.5 text-xs text-muted">Mono or spot colour: mention it in notes and your manager will advise.</p>
            </div>
          </div>

          <div>
            <label class="label" for="notes">Anything else your manager should know?</label>
            <textarea
              id="notes"
              v-model="notes"
              rows="3"
              maxlength="600"
              class="field min-h-[92px]"
              :aria-invalid="!!errors.notes"
              aria-describedby="notes-help"
              placeholder="Mono or spot colour, finishing such as lamination, intended use, or a reference brief"
              @blur="validate({ quantity: String(quantity), location, notes })"
              @input="clear('notes')"
            ></textarea>
            <FieldHint id="notes-help" :hint="`${notes.length}/600 characters`" :error="errors.notes" />
          </div>

          <div>
            <div class="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p class="label">Choose your print manager</p>
                <p class="text-xs text-muted">Three managers at a time. Each one shows their price for this brief.</p>
                <span class="live-pill mt-2"><span class="pulse-dot" aria-hidden="true"></span>Live availability</span>
              </div>
              <button type="button" class="btn btn-secondary" data-testid="manager-action" @click="onManagerButton">
                {{ refreshLabel }}
              </button>
            </div>

            <div class="mt-3 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(260px,5fr)]" role="radiogroup" aria-label="Print managers">
              <label
                v-for="card in recommendedCards"
                :key="card.id"
                class="manager-card"
                :class="card.id === recommendedId ? 'manager-card-big' : 'manager-card-small'"
                :data-testid="`manager-card-${card.id}`"
              >
                <input v-model="managerChoice" type="radio" name="manager" class="sr-only" :value="card.id" :data-recommended="card.id === recommendedId" />
                <span v-if="card.id === recommendedId" class="manager-ribbon">Recommended</span>
                <span class="flex items-start gap-3">
                  <span class="manager-avatar" aria-hidden="true">{{ card.initials }}</span>
                  <span class="min-w-0">
                    <span class="block font-bold text-ink" :class="card.id === recommendedId ? 'text-lg' : 'text-sm'">{{ card.name }}</span>
                    <span class="block text-xs text-muted">{{ card.serviceArea }}</span>
                    <span v-if="card.availability" class="manager-availability"><span class="pulse-dot" aria-hidden="true"></span>{{ card.availability }}</span>
                  </span>
                </span>
                <span class="mt-3 text-xs leading-5 text-muted">{{ card.description }}</span>
                <span class="manager-divider mt-auto flex items-end justify-between gap-3">
                  <span class="min-w-0">
                    <span class="mini-label block">Indicative price</span>
                    <template v-if="card.total !== null">
                      <span class="price block" :class="card.id === recommendedId ? 'text-2xl' : 'text-lg'" :data-testid="`manager-price-${card.id}`">{{ formatKes(card.total) }}</span>
                    </template>
                    <span v-else class="block text-xs text-muted">Price from your brief</span>
                  </span>
                  <span v-if="selectedManagerId === card.id" class="manager-stamp">Your manager</span>
                </span>
                <span class="btn w-full" :class="card.id === recommendedId ? 'btn-primary' : 'btn-secondary'">
                  {{ selectedManagerId === card.id ? 'Selected' : (card.id === recommendedId ? 'Choose ' + card.name.split(' ')[0] : 'Select ' + card.name.split(' ')[0]) }}
                </span>
              </label>
              <div class="grid gap-4">
                <label
                  v-for="card in otherCards"
                  :key="card.id"
                  class="manager-card"
                  :class="card.id === recommendedId ? 'manager-card-big' : 'manager-card-small'"
                  :data-testid="`manager-card-${card.id}`"
                >
                  <input v-model="managerChoice" type="radio" name="manager" class="sr-only" :value="card.id" :data-recommended="card.id === recommendedId" />
                  <span v-if="card.id === recommendedId" class="manager-ribbon">Recommended</span>
                  <span class="flex items-start gap-3">
                    <span class="manager-avatar" aria-hidden="true">{{ card.initials }}</span>
                    <span class="min-w-0">
                      <span class="block font-bold text-ink" :class="card.id === recommendedId ? 'text-lg' : 'text-sm'">{{ card.name }}</span>
                      <span class="block text-xs text-muted">{{ card.serviceArea }}</span>
                      <span v-if="card.availability" class="manager-availability"><span class="pulse-dot" aria-hidden="true"></span>{{ card.availability }}</span>
                    </span>
                  </span>
                  <span class="mt-3 text-xs leading-5 text-muted">{{ card.description }}</span>
                  <span class="manager-divider mt-auto flex items-end justify-between gap-3">
                    <span class="min-w-0">
                      <span class="mini-label block">Indicative price</span>
                      <template v-if="card.total !== null">
                        <span class="price block" :class="card.id === recommendedId ? 'text-2xl' : 'text-lg'" :data-testid="`manager-price-${card.id}`">{{ formatKes(card.total) }}</span>
                      </template>
                      <span v-else class="block text-xs text-muted">Price from your brief</span>
                    </span>
                    <span v-if="selectedManagerId === card.id" class="manager-stamp">Your manager</span>
                  </span>
                  <span class="btn w-full" :class="card.id === recommendedId ? 'btn-primary' : 'btn-secondary'">
                    {{ selectedManagerId === card.id ? 'Selected' : (card.id === recommendedId ? 'Choose ' + card.name.split(' ')[0] : 'Select ' + card.name.split(' ')[0]) }}
                  </span>
                </label>
              </div>
            </div>
            <p v-if="managerChoice === null" class="mt-2 text-xs text-muted">
              Printy suggests the most recommended manager unless you pick another.
            </p>
          </div>

          <div v-if="isAnonymous" class="app-surface p-4 sm:p-5" data-testid="identity-section">
            <p class="label">Your details</p>
            <p class="text-xs leading-5 text-muted">Printy emails a single-use link to confirm this request. Your configuration is kept while you do this.</p>
            <div class="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <label class="label" for="identity-name">Full name</label>
                <input id="identity-name" v-model="identityName" class="field" autocomplete="name" required maxlength="80" placeholder="e.g. Amina Otieno" />
              </div>
              <div>
                <label class="label" for="identity-email">Email address</label>
                <input id="identity-email" v-model="identityEmail" type="email" class="field" autocomplete="email" required placeholder="you@example.com" />
              </div>
            </div>
            <div class="mt-4">
              <label class="label" for="identity-phone">Phone (optional)</label>
              <input id="identity-phone" v-model="identityPhone" class="field" autocomplete="tel" placeholder="+254 7XX XXX XXX" />
              <p class="mt-1.5 text-xs text-muted">Only for delivery coordination. A phone number does not verify your identity.</p>
            </div>
          </div>

          <div class="flex gap-2 rounded-lg bg-[#fbf7ee] p-3 text-xs leading-5 text-[#806b49]">
            <Info :size="15" class="mt-0.5 shrink-0" />
            <p>
              Sending this request creates a request, not an order. Your manager will confirm the specification, price and timing before you decide.
            </p>
          </div>

          <p v-if="error || store.error" role="alert" class="text-sm text-danger">{{ error || store.error }}</p>

          <div class="flex flex-col-reverse justify-end gap-2 border-t border-[#eee9e2] pt-4 sm:flex-row">
            <NuxtLink v-if="!isAnonymous" to="/buyer" class="btn btn-secondary">Save for later</NuxtLink>
            <button class="btn btn-primary btn-cta w-full" :disabled="store.busy">
              {{ store.busy ? 'Sending…' : (isAnonymous ? 'Continue to verify email' : 'Send quote request') }} <ArrowRight :size="15" />
            </button>
          </div>
        </form>

        <section v-else class="app-surface mt-6 space-y-5 p-5 sm:p-7" data-testid="verification-pending" aria-live="polite">
          <div>
            <p class="kicker">Almost done</p>
            <h2 class="page-title mt-2 text-xl">Check your email to send this request.</h2>
            <p class="mt-2 text-sm leading-6 text-muted">
              We will send a single-use link to <strong class="text-ink">{{ pendingLink.email }}</strong>. It expires in 30 minutes. Your configuration is saved with it.
            </p>
          </div>
          <div class="rounded-lg border border-[#e9ddca] bg-[#fbf7ee] p-3 text-xs leading-5 text-[#806b49]" data-testid="simulation-notice">
            <strong>Prototype simulation.</strong> No email is sent in this prototype. The button below stands in for the link in the email.
          </div>
          <dl class="grid gap-3 text-sm sm:grid-cols-2" data-testid="saved-configuration">
            <div><dt class="mini-label">Product</dt><dd class="font-semibold text-ink">{{ selectedProduct?.name }}</dd></div>
            <div><dt class="mini-label">Quantity</dt><dd>{{ quantity }} pieces</dd></div>
            <div><dt class="mini-label">Size and paper</dt><dd>{{ sizeLabel }} · {{ paperLabel }}</dd></div>
            <div><dt class="mini-label">Sides</dt><dd>{{ sidesLabel }}</dd></div>
            <div><dt class="mini-label">Manager</dt><dd>{{ managerName }}</dd></div>
            <div><dt class="mini-label">Delivery or collection</dt><dd>{{ location }}</dd></div>
            <div v-if="estimate.status === 'estimate'" class="sm:col-span-2"><dt class="mini-label">Indicative estimate</dt><dd>{{ formatKes(estimate.total) }} · an estimate, not a quote</dd></div>
          </dl>
          <div class="flex flex-col gap-2 sm:flex-row">
            <button type="button" class="btn btn-primary w-full" data-testid="open-verification-link" @click="openSimulatedLink">Open the verification link (simulated)</button>
            <button type="button" class="btn btn-secondary w-full sm:w-auto" data-testid="resend-link" @click="resendLink">Send a new link</button>
          </div>
        </section>
      </section>

      <aside class="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <section class="app-surface p-5" role="status" aria-live="polite" data-testid="estimate-panel">
          <p class="mini-label">Indicative estimate</p>

          <template v-if="estimate.status === 'estimate' && managerEstimate.status === 'estimate'">
            <p class="mt-2 text-xl font-bold leading-tight text-ink" data-testid="estimate-range">
              {{ formatKes(managerEstimate.range.low) }} – {{ formatKes(managerEstimate.range.high) }}
            </p>
            <p class="text-xs text-muted">
              for {{ estimate.quantity.toLocaleString('en-KE') }} pieces · typical {{ formatKes(managerEstimate.range.median) }}
            </p>
            <p class="mt-2 text-xs leading-5 text-muted">
              The range covers the middle of our print managers' prices. Your chosen manager confirms the final figure.
            </p>
            <ul class="mt-4 space-y-2 border-t border-[#eee9e2] pt-3 text-xs leading-5">
              <li v-for="line in estimate.lines" :key="line.label" class="flex justify-between gap-3">
                <span class="text-ink">{{ line.label }}<span class="block text-muted">{{ line.formula }}</span></span>
              </li>
            </ul>
            <p class="mt-4 text-xs font-semibold text-ink">Not included</p>
            <ul class="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted">
              <li v-for="item in estimate.excluded" :key="item">{{ item }}</li>
            </ul>
            <p class="mt-4 rounded-lg bg-[#f8eee7] p-3 text-xs leading-5 text-ink">
              This is an estimate, not a quote. Your manager confirms the final price, specification and timing.
            </p>
          </template>

          <template v-else>
            <p class="mt-2 text-sm font-semibold text-ink" data-testid="estimate-unavailable">No estimate yet</p>
            <p class="mt-1 text-xs leading-5 text-muted">{{ estimate.status === 'unavailable' ? estimate.reason : '' }}</p>
            <p class="mt-3 text-xs leading-5 text-ink">{{ estimate.status === 'unavailable' ? estimate.nextStep : '' }}</p>
            <p v-if="!pricedHere" class="mt-3 text-xs leading-5 text-muted">Your manager will price this product from your brief.</p>
          </template>
        </section>

        <div class="app-surface p-5">
          <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f8eee7] text-action">
            <FileText :size="17" />
          </span>
          <h2 class="mt-4 font-bold text-ink">What happens next?</h2>
          <ol class="mt-4 space-y-3 text-xs leading-5 text-muted">
            <li class="flex gap-2"><span class="font-bold text-action">01</span>Your manager checks your brief.</li>
            <li class="flex gap-2"><span class="font-bold text-action">02</span>They coordinate production options and share a clear quote.</li>
            <li class="flex gap-2"><span class="font-bold text-action">03</span>You decide whether to accept or ask for changes.</li>
          </ol>
        </div>

        <div class="rounded-xl bg-ink p-5 text-white">
          <p class="text-sm font-bold">The printer isn't your point of contact.</p>
          <p class="mt-2 text-xs leading-5 text-white/60">
            Your chosen manager coordinates with a suitable print partner. Shop identity and internal pricing stay out of your buyer view.
          </p>
        </div>
      </aside>
    </div>
  </div>
</template>
