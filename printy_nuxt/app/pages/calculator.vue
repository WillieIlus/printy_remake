<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ArrowRight, BadgeCheck, Check, Clock3, UploadCloud } from 'lucide-vue-next'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseLoader from '~/components/ui/BaseLoader.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseTextarea from '~/components/ui/BaseTextarea.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import ArtworkUploader from '~/components/artwork/ArtworkUploader.vue'
import { useQuotesStore } from '~/stores/quotes'
import { useAuthStore } from '~/stores/auth'
import { useToastStore } from '~/stores/toast'
import { formatKes } from '~/utils/format'
import type { ApiError } from '~/types'

definePageMeta({ layout: 'default', public: true })

const quotes = useQuotesStore()
const auth = useAuthStore()
const toasts = useToastStore()
const api = useApi()

/*
  Canonical calculator spec. Values are the printy_api vocabulary
  (`CalculatorConfigPreviewSerializer`, workflow_serializers.py:335):
  product_type business_card|flyer|label_sticker|letterhead|booklet|large_format,
  print_sides SIMPLEX|DUPLEX, color_mode COLOR|BW, PaperCategory slugs,
  lamination none|gloss-lamination|matt-lamination, speed_tier tiers.
  The friendly labels below are only for the UI.
*/

interface ProductOption {
  value: 'business_card' | 'flyer' | 'label_sticker' | 'letterhead' | 'booklet' | 'large_format'
  label: string
  category: string
  image: string
}

// Product photography from the updated design (screen 05).
const products: ProductOption[] = [
  { value: 'business_card', label: 'Business Cards', category: 'Marketing print', image: '/products/business-cards.jpg' },
  { value: 'flyer', label: 'Flyers', category: 'Marketing print', image: '/products/flyers.jpg' },
  { value: 'label_sticker', label: 'Label Stickers / Tictac', category: 'Labels and stickers', image: '/products/label-stickers.jpg' },
  { value: 'letterhead', label: 'Letterheads / Conqueror', category: 'Office stationery', image: '/products/letterheads.jpg' },
  { value: 'booklet', label: 'Booklets', category: 'Brochures and booklets', image: '/products/booklets.jpg' },
  { value: 'large_format', label: 'Large Format', category: 'Signage and banners', image: '/products/large-format.jpg' },
]

const SIZES_BY_PRODUCT: Record<ProductOption['value'], string[]> = {
  business_card: ['90x55mm', '85x55mm'],
  flyer: ['A6', 'A5', 'A4'],
  label_sticker: ['A6', 'A5', 'A4'],
  letterhead: ['A4', 'A5'],
  booklet: ['A5', 'A4'],
  large_format: ['A2', 'A1', 'A0'],
}

const PAPER_OPTIONS = [
  { value: '', label: 'No preference' },
  { value: 'matt', label: 'Matt' },
  { value: 'gloss', label: 'Gloss' },
  { value: 'ivory', label: 'Ivory' },
  { value: 'artcard', label: 'Art Card' },
  { value: 'special', label: 'Special paper' },
  { value: 'other', label: 'Other' },
]

const LAMINATION_OPTIONS = [
  { value: 'none', label: 'No lamination' },
  { value: 'gloss-lamination', label: 'Gloss lamination' },
  { value: 'matt-lamination', label: 'Matt lamination' },
]

const QUANTITY_PRESETS = [100, 300, 500, 1000]

type SpeedTier = 'standard' | 'faster' | 'fastest'

const form = reactive({
  product: 'business_card' as ProductOption['value'],
  quantity: 100,
  customQuantity: '',
  size: '90x55mm',
  paper: '',
  gsm: 300 as number | null,
  customGsm: '',
  color_mode: 'COLOR' as 'COLOR' | 'BW',
  sides: 'DUPLEX' as 'SIMPLEX' | 'DUPLEX',
  lamination: 'matt-lamination',
  corners: false, // corner_rounding: square=false, round=true
  speed_tier: 'standard' as SpeedTier,
  location: '',
  note: '',
})

const sizes = computed(() => SIZES_BY_PRODUCT[form.product])
watch(
  () => form.product,
  () => {
    form.size = SIZES_BY_PRODUCT[form.product][0] ?? 'A4'
  },
)

const resolvedQuantity = computed(() => {
  if (form.customQuantity) {
    const parsed = Number(form.customQuantity)
    return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : null
  }
  return form.quantity
})
const resolvedGsm = computed(() => {
  if (form.customGsm) {
    const parsed = Number(form.customGsm)
    return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : null
  }
  return form.gsm
})

/** Canonical payload shared by the preview, the manager matching and intake. */
function specPayload() {
  return {
    product_type: form.product,
    quantity: resolvedQuantity.value,
    finished_size: form.size,
    requested_paper_category: form.paper || null,
    requested_gsm: resolvedGsm.value,
    color_mode: form.color_mode,
    print_sides: form.sides,
    lamination: form.lamination === 'none' ? null : form.lamination,
    corner_rounding: form.corners,
    speed_tier: form.speed_tier,
    // Product-specific required fields (defaults from the backend's calculator
    // config). Without them sticker/booklet specs answer "add more details"
    // instead of pricing. The manager confirms the real spec in the Job Ticket.
    ...(form.product === 'label_sticker'
      ? { shape: 'rectangle', cut_type: 'kiss_cut' }
      : {}),
    ...(form.product === 'booklet'
      ? { total_pages: 16, binding_type: 'saddle_stitch' }
      : {}),
  }
}

/* ---------------- Server-priced preview (CalculatorConfigPreviewView) ---------------- */

interface SpeedOption {
  key: SpeedTier
  label: string
  total: string | number | null
  per_piece?: string | number | null
  turnaround_hours: number | null
}

interface PublicPreview {
  can_calculate: boolean
  price_mode: string | null
  estimate_min: number | string | null
  estimate_max: number | string | null
  display_price_text: string | null
  display_mode: string | null
  confidence_label: string | null
  source_label: string | null
  message: string | null
  summary: string | null
  missing_fields: string[]
  warnings: string[]
  assumptions: string[]
  matches_count: number
  currency?: string
  speed_options: SpeedOption[]
}

const preview = ref<PublicPreview | null>(null)
const previewLoading = ref(false)
const previewError = ref<string | null>(null)

/* ---------------- Recommended managers (PublicRecommendedManagersView, AllowAny) ---------------- */

interface ManagerCardData {
  public_id: string
  display_name: string
  photo_url: string | null
  verified: boolean
  online: boolean
  availability: { status?: string; label?: string }
  ready_by: string | null
  ready_label: string
  price: { total: string; per_piece: string; currency: string } | null
  completed_jobs: number
  on_time_pct: number | null
  recommended: boolean
}

interface ManagerTier {
  key: SpeedTier
  label: string
  not_offered: boolean
  turnaround_hours: number | null
  managers: ManagerCardData[]
}

const managerTiers = ref<ManagerTier[]>([])
const managersLoading = ref(false)
const chosenManagerId = ref<string | null>(null)

const activeTier = computed(
  () => managerTiers.value.find((tier) => tier.key === form.speed_tier) ?? null,
)
const shownManagers = computed(() => activeTier.value?.managers ?? [])
const chosenManager = computed(
  () => shownManagers.value.find((manager) => manager.public_id === chosenManagerId.value) ?? null,
)

// Switching speed tier invalidates the previous pick: prices and qualifiers change.
watch(
  () => form.speed_tier,
  () => {
    chosenManagerId.value = null
  },
)

/* ---------------- Debounced fetches (browser only) ---------------- */

let fetchTimer: ReturnType<typeof setTimeout> | undefined

async function fetchSpecData() {
  const payload = specPayload()
  previewLoading.value = true
  managersLoading.value = true
  previewError.value = null
  try {
    const [previewData, managerData] = await Promise.all([
      api.post<PublicPreview>('/calculator/public-preview/', payload),
      api
        .post<{ tiers: Record<string, ManagerTier>; meta: { currency?: string } }>(
          '/public/recommended-managers/',
          payload,
        )
        .catch(() => null),
    ])
    preview.value = previewData
    const tiers = managerData?.tiers ? Object.values(managerData.tiers) : []
    managerTiers.value = tiers.filter((tier) => !tier.not_offered)
  } catch (err) {
    preview.value = null
    managerTiers.value = []
    previewError.value = (err as { message?: string }).message ?? 'The calculator is unavailable right now.'
  } finally {
    previewLoading.value = false
    managersLoading.value = false
  }
}

watch(
  () => ({
    product: form.product,
    quantity: resolvedQuantity.value,
    size: form.size,
    paper: form.paper,
    gsm: resolvedGsm.value,
    color_mode: form.color_mode,
    sides: form.sides,
    lamination: form.lamination,
    corners: form.corners,
  }),
  () => {
    // The preview is server-priced: browser only (see docs/decisions.md #22).
    if (!import.meta.client) return
    clearTimeout(fetchTimer)
    fetchTimer = setTimeout(fetchSpecData, 350)
  },
  { deep: true, immediate: true },
)

onMounted(fetchSpecData)

/* ---------------- Estimate panel ---------------- */

/* Selected tier's estimate: the standard range re-scaled by the backend's own
   tier multiplier (speed_options totals), so the headline follows the tier the
   buyer picks — never a browser-invented price. */
const tierEstimate = computed(() => {
  const data = preview.value
  if (!data) return null
  const scaled = tierScaledEstimate(data.estimate_min, data.estimate_max, data.speed_options, form.speed_tier)
  if (!scaled) return null
  const text =
    scaled.multiplier !== 1
      ? `From ${formatKes(scaled.min)} to ${formatKes(scaled.max)}`
      : (data.display_price_text ?? `From ${formatKes(scaled.min)} to ${formatKes(scaled.max)}`)
  return { ...scaled, text }
})

const estimatePrice = computed(() => {
  const data = preview.value
  if (!data) return null
  if (tierEstimate.value) return tierEstimate.value.text
  if (data.display_price_text) return data.display_price_text
  return null
})

const estimateNote = computed(() => {
  const data = preview.value
  if (!data) return null
  if (!data.can_calculate) {
    return (
      data.message ??
      (data.missing_fields.length
        ? `Add ${data.missing_fields.join(', ').replace(/_/g, ' ')} to see a price.`
        : 'Add more spec details to see a price.')
    )
  }
  const tierLabel = data.speed_options?.find((option) => option.key === form.speed_tier)?.label
  if (tierLabel && tierLabel !== 'Standard' && data.source_label) {
    return `${data.source_label} · ${tierLabel} turnaround`
  }
  return data.source_label ?? null
})

/* ---------------- Artwork + submit (intake contract) ---------------- */

const artworkFile = ref<File | null>(null)
const artworkUploading = ref(false)
const submitting = ref(false)
const submitError = ref<string | null>(null)

const SESSION_STORAGE_KEY = 'printy-guest-session'

function guestSessionKey(): string {
  if (import.meta.server) return ''
  let key = localStorage.getItem(SESSION_STORAGE_KEY) ?? ''
  if (key.length < 16) {
    key =
      (globalThis.crypto?.randomUUID?.().replace(/-/g, '') ?? '') ||
      `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`
    key = key.slice(0, 32)
    localStorage.setItem(SESSION_STORAGE_KEY, key)
  }
  return key
}

async function submit() {
  // Intake is buyer-only on the backend (IsBuyerActor): managers, printers and
  // superusers get a clear explanation instead of a network 403.
  if (auth.isAuthenticated && auth.activeRole && auth.activeRole !== 'buyer') {
    const who: Record<string, string> = {
      manager: 'a print manager',
      printer: 'a print partner',
      admin: 'a Printy admin',
    }
    const role = who[auth.activeRole] ?? auth.activeRole
    submitError.value =
      `Job Tickets are created from a buyer account. You are signed in as ${role} — ` +
      'sign in with a buyer account to order printing.'
    toasts.error('Buyer account required', submitError.value)
    return
  }
  submitting.value = true
  submitError.value = null
  try {
    let artworkToken: string | null = null
    let artworkFilename: string | null = null
    if (artworkFile.value) {
      artworkUploading.value = true
      const uploadForm = new FormData()
      uploadForm.append('session_key', guestSessionKey())
      uploadForm.append('file', artworkFile.value)
      const uploaded = await api.upload<{ artwork_token: string; filename: string }>(
        '/calculator/artwork-upload/',
        uploadForm,
      )
      artworkToken = uploaded.artwork_token
      artworkFilename = uploaded.filename
      artworkUploading.value = false
    }

    const chosen = chosenManager.value
    const result = await quotes.submitRequest({
      // Guest drafts are claimed by session key (guest-quote persistence audit).
      session_key: guestSessionKey(),
      ...(chosen
        ? {
            selected_manager_public_id: chosen.public_id,
            manager_selection_mode: 'client_selected',
          }
        : { manager_selection_mode: 'printy_auto' }),
      calculator_inputs_snapshot: specPayload(),
      pricing_snapshot: preview.value
        ? {
            estimate_min: tierEstimate.value?.min ?? preview.value.estimate_min,
            estimate_max: tierEstimate.value?.max ?? preview.value.estimate_max,
            display_price_text: tierEstimate.value?.text ?? preview.value.display_price_text,
            source_label: preview.value.source_label,
            confidence_label: preview.value.confidence_label,
            speed_tier: form.speed_tier,
            speed_options: preview.value.speed_options,
          }
        : null,
      request_details_snapshot: {
        location: form.location || null,
        note: form.note || null,
        artwork_declaration: artworkFile.value ? 'upload_now' : 'later',
      },
      ...(artworkToken
        ? { artwork_token: artworkToken, artwork_filename: artworkFilename ?? undefined }
        : {}),
    })

    toasts.success('Job Ticket created', `${result.intake_reference} was sent to ${result.manager_name}.`)
    await navigateTo(`/buyer/jobs/${result.intake_reference}`)
  } catch (err) {
    const apiError = err as ApiError
    if (apiError.status === 401) {
      toasts.info(
        'Sign in to submit',
        'Create a free account or sign in — your spec is kept on this device.',
      )
      await navigateTo('/auth/sign-in?next=/calculator')
      return
    }
    submitError.value = apiError.message ?? 'Could not create the Job Ticket.'
  } finally {
    submitting.value = false
    artworkUploading.value = false
  }
}

const nextSteps = [
  ['Quote', 'Your manager sends the final price here.'],
  ['Payment', 'Pay by M-Pesa only after you accept.'],
  ['Artwork', 'Upload, preview and approve your file.'],
  ['Production', 'Your manager coordinates printing and QC.'],
  ['Delivery', 'Track dispatch and confirm receipt privately.'],
] as const

function firstName(fullName: string): string {
  return fullName.split(' ')[0] ?? fullName
}

function managerSubtitle(manager: ManagerCardData): string {
  if (!manager.completed_jobs) return 'Verified · New on Printy'
  return `Verified · ${manager.completed_jobs} Job Ticket${manager.completed_jobs === 1 ? '' : 's'}`
}
</script>

<template>
  <div class="container-page py-8 lg:py-12">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p class="kicker">Instant price</p>
        <h1 class="page-title mt-2">Plan your print job</h1>
        <p class="page-subtitle max-w-xl">
          Tell us what you need and see a live estimate in seconds. Submitting creates
          one Job Ticket — your manager confirms the final quote inside it.
        </p>
      </div>
      <span
        class="neu-badge mt-1 px-3 py-2 text-[10px] font-bold uppercase tracking-[.08em]"
      >Server-priced preview · Same ticket from estimate to delivery</span>
    </div>

    <div class="mt-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <!-- Left: the spec, every choice a card or chip (never a dropdown) -->
      <div class="flex flex-col gap-5">
        <RaisedSurface class="p-5">
          <p class="label-caps">Product</p>
          <div class="mt-3 grid gap-3 sm:grid-cols-2">
            <button
              v-for="product in products"
              :key="product.value"
              type="button"
              :class="[
                'group flex items-center gap-3 rounded-panel border p-3 text-left transition',
                form.product === product.value
                  ? 'border-brand bg-brand-soft shadow-[0_10px_20px_-12px_rgba(214,66,37,.45)]'
                  : 'border-line bg-surface hover:border-line-2',
              ]"
              @click="form.product = product.value"
            >
              <img
                :src="product.image"
                :alt="product.label"
                class="h-[74px] w-[118px] flex-none rounded-card object-cover"
                loading="lazy"
              />
              <span class="min-w-0">
                <span class="flex items-center gap-1.5 font-bold text-ink">
                  {{ product.label }}
                  <Check
                    v-if="form.product === product.value"
                    :size="15"
                    class="flex-none text-brand"
                  />
                </span>
                <span class="mt-0.5 block text-xs text-muted">{{ product.category }}</span>
              </span>
            </button>
          </div>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <p class="label-caps">Quantity · Number of pieces</p>
          <div class="chip-row mt-3">
            <button
              v-for="preset in QUANTITY_PRESETS"
              :key="preset"
              type="button"
              :class="[
                'chip',
                form.quantity === preset && !form.customQuantity ? 'is-selected' : '',
              ]"
              @click="form.quantity = preset; form.customQuantity = ''"
            >
              {{ preset.toLocaleString('en-KE') }}
            </button>
          </div>
          <div class="mt-3 max-w-[220px]">
            <BaseInput
              v-model="form.customQuantity"
              type="number"
              label="Custom quantity"
              placeholder="Custom number of pieces"
            />
          </div>
        </RaisedSurface>

        <div class="grid gap-5 sm:grid-cols-2">
          <RaisedSurface class="p-5">
            <p class="label-caps">Size</p>
            <div class="chip-row mt-3">
              <button
                v-for="size in sizes"
                :key="size"
                type="button"
                :class="['chip', form.size === size ? 'is-selected' : '']"
                @click="form.size = size"
              >
                {{ size.replace('mm', ' mm') }}
              </button>
            </div>
          </RaisedSurface>

          <RaisedSurface class="p-5">
            <p class="label-caps">Paper</p>
            <div class="chip-row mt-3">
              <button
                v-for="paper in PAPER_OPTIONS"
                :key="paper.value || 'any'"
                type="button"
                :class="['chip', form.paper === paper.value ? 'is-selected' : '']"
                @click="form.paper = paper.value"
              >
                {{ paper.label }}
              </button>
            </div>
          </RaisedSurface>
        </div>

        <RaisedSurface class="p-5">
          <p class="label-caps">Paper weight</p>
          <div class="chip-row mt-3">
            <button
              type="button"
              :class="['chip', !resolvedGsm && !form.customGsm ? 'is-selected' : '']"
              @click="form.gsm = null; form.customGsm = ''"
            >
              No preference
            </button>
            <button
              v-for="gsm in [250, 300, 350]"
              :key="gsm"
              type="button"
              :class="['chip', form.gsm === gsm && !form.customGsm ? 'is-selected' : '']"
              @click="form.gsm = gsm; form.customGsm = ''"
            >
              {{ gsm }} gsm
            </button>
          </div>
          <div class="mt-3 max-w-[220px]">
            <BaseInput
              v-model="form.customGsm"
              type="number"
              label="Custom GSM"
              placeholder="Custom paper weight"
            />
          </div>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <p class="label-caps">Colour / Sides</p>
          <div class="chip-row mt-3">
            <button
              type="button"
              :class="['chip', form.color_mode === 'COLOR' ? 'is-selected' : '']"
              @click="form.color_mode = 'COLOR'"
            >
              Full colour
            </button>
            <button
              type="button"
              :class="['chip', form.color_mode === 'BW' ? 'is-selected' : '']"
              @click="form.color_mode = 'BW'"
            >
              Black only
            </button>
            <span class="mx-1 hidden w-px self-stretch bg-line sm:block" aria-hidden="true"></span>
            <button
              type="button"
              :class="['chip', form.sides === 'SIMPLEX' ? 'is-selected' : '']"
              @click="form.sides = 'SIMPLEX'"
            >
              Single sided
            </button>
            <button
              type="button"
              :class="['chip', form.sides === 'DUPLEX' ? 'is-selected' : '']"
              @click="form.sides = 'DUPLEX'"
            >
              Double sided
            </button>
          </div>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <p class="label-caps">Cover finish / Corners</p>
          <div class="chip-row mt-3">
            <button
              v-for="lamination in LAMINATION_OPTIONS"
              :key="lamination.value"
              type="button"
              :class="['chip', form.lamination === lamination.value ? 'is-selected' : '']"
              @click="form.lamination = lamination.value"
            >
              {{ lamination.label }}
            </button>
            <span class="mx-1 hidden w-px self-stretch bg-line sm:block" aria-hidden="true"></span>
            <button
              type="button"
              :class="['chip', !form.corners ? 'is-selected' : '']"
              @click="form.corners = false"
            >
              Square corners
            </button>
            <button
              type="button"
              :class="['chip', form.corners ? 'is-selected' : '']"
              @click="form.corners = true"
            >
              Round corners
            </button>
          </div>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <p class="label-caps">Delivery / Collection location</p>
          <div class="mt-3">
            <BaseInput
              v-model="form.location"
              label="Delivery or collection location"
              placeholder="e.g. Westlands, weekday morning"
            />
          </div>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <div class="flex items-center justify-between gap-3">
            <p class="label-caps mb-0">Artwork</p>
            <UploadCloud :size="18" class="text-brand" />
          </div>
          <p class="mt-2 text-xs leading-5 text-muted">
            Have artwork ready? PDF, AI, PNG or JPG — print-ready files preferred.
          </p>
          <div class="mt-3">
            <ArtworkUploader
              :uploading="artworkUploading"
              @select="artworkFile = $event"
              @clear="artworkFile = null"
            />
          </div>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <div class="flex items-baseline justify-between gap-3">
            <p class="label-caps mb-0">Note for your manager</p>
            <span class="text-[10.5px] text-muted">Optional</span>
          </div>
          <div class="mt-3">
            <BaseTextarea
              v-model="form.note"
              label="Note for your manager"
              placeholder="Anything else your manager should know…"
              :rows="3"
            />
          </div>
        </RaisedSurface>

        <InsetSurface class="p-5">
          <p class="font-bold text-ink">One reference, everything connected</p>
          <p class="mt-2 text-xs leading-5 text-ink-2">
            Submitting creates your Job Ticket. The same JT reference, conversation,
            files and history continue through quote, payment, artwork, production and
            delivery — there is no second place to look.
          </p>
          <ol class="mt-3 flex flex-wrap gap-2">
            <li
              v-for="stage in ['Quote', 'Payment', 'Artwork', 'Production', 'Delivery']"
              :key="stage"
              class="rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-semibold text-ink-2"
            >
              {{ stage }}
            </li>
          </ol>
          <p class="mt-3 text-xs text-muted">
            You only pay after you accept the quote, and your manager confirms the final
            price inside the ticket.
          </p>
        </InsetSurface>
      </div>

      <!-- Right: managers, turnaround, live estimate -->
      <div class="flex flex-col gap-5 lg:sticky lg:top-6 lg:self-start">
        <RaisedSurface class="p-5">
          <p class="kicker">Verified managers</p>
          <p class="mt-1 font-bold text-ink">Managers who can handle this job</p>
          <p class="mt-1 text-xs leading-5 text-muted">
            Based on your spec. Pick who runs your Job Ticket —
            the orange corner tab marks our recommendation.
          </p>

          <p v-if="managersLoading && !shownManagers.length" class="mt-4 text-xs text-muted">
            Matching managers to your spec…
          </p>
          <p v-else-if="!shownManagers.length" class="mt-4 text-xs text-muted">
            No verified managers are free for this spec right now — Printy will assign
            one when you submit.
          </p>

          <div class="mt-4 flex flex-col gap-3">
            <div
              v-for="manager in shownManagers"
              :key="manager.public_id"
              :class="[
                'relative overflow-hidden rounded-panel border p-4 transition',
                chosenManagerId === manager.public_id
                  ? 'border-brand bg-brand-soft'
                  : 'border-line bg-surface-2',
              ]"
            >
              <span
                v-if="manager.recommended"
                class="absolute right-0 top-0 rounded-bl-[10px] bg-brand px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.06em] text-white"
              >Recommended</span>

              <div class="flex items-center gap-3">
                <img
                  v-if="manager.photo_url"
                  :src="manager.photo_url"
                  :alt="manager.display_name"
                  class="h-10 w-10 rounded-full object-cover"
                />
                <span
                  v-else
                  class="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-ink text-xs font-bold text-white"
                >{{ manager.display_name.slice(0, 2).toUpperCase() }}</span>
                <div class="min-w-0">
                  <p class="flex items-center gap-1.5 truncate font-bold text-ink">
                    {{ manager.display_name }}
                    <BadgeCheck v-if="manager.verified" :size="14" class="flex-none text-brand" />
                  </p>
                  <p class="truncate text-[11px] text-muted">{{ managerSubtitle(manager) }}</p>
                </div>
              </div>

              <dl class="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt class="mini-label">Availability</dt>
                  <dd class="mt-0.5 font-semibold text-ink-2">{{ manager.availability?.label ?? '—' }}</dd>
                </div>
                <div>
                  <dt class="mini-label">Turnaround</dt>
                  <dd class="mt-0.5 font-semibold text-ink-2">{{ manager.ready_label || '—' }}</dd>
                </div>
              </dl>

              <div class="mt-3 flex items-center justify-between gap-2">
                <p class="tabular-nums font-bold text-ink">
                  {{ manager.price ? formatKes(Number(manager.price.total)) : 'Price on quote' }}
                </p>
                <BaseButton
                  size="sm"
          :variant="chosenManagerId === manager.public_id ? 'brand' : 'raised'"
                  @click="
                    chosenManagerId =
                      chosenManagerId === manager.public_id ? null : manager.public_id
                  "
                >
                  <template v-if="chosenManagerId === manager.public_id">Chosen ✓</template>
                  <template v-else>Choose {{ firstName(manager.display_name) }}</template>
                </BaseButton>
              </div>
            </div>
          </div>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <p class="kicker">Choose your turnaround</p>
          <p class="mt-1 text-xs text-muted">Standard pricing for the managers above.</p>
          <div class="mt-3 flex flex-col gap-2.5">
            <button
              v-for="tier in managerTiers"
              :key="tier.key"
              type="button"
              :class="[
                'flex items-center justify-between gap-3 rounded-panel border p-3.5 text-left transition',
                form.speed_tier === tier.key
                  ? 'border-brand bg-brand-soft'
                  : 'border-line bg-surface-2 hover:border-line-2',
              ]"
              @click="form.speed_tier = tier.key"
            >
              <span>
                <span class="font-bold text-ink">{{ tier.label }}</span>
                <span class="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                  <Clock3 :size="12" />
                  {{ tier.managers[0]?.ready_label || (tier.turnaround_hours ? `${tier.turnaround_hours} working hours` : '—') }}
                </span>
              </span>
              <span class="tabular-nums text-sm font-bold text-ink">
                {{
                  preview?.speed_options?.find((option) => option.key === tier.key)?.total != null
                    ? formatKes(Number(preview?.speed_options?.find((option) => option.key === tier.key)?.total))
                    : '—'
                }}
              </span>
            </button>
          </div>
        </RaisedSurface>

        <div class="app-surface p-5">
          <p class="kicker">Estimated buyer price</p>
          <BaseLoader v-if="previewLoading && !estimatePrice" class="mt-4" label="Pricing your spec" />
          <template v-else-if="previewError">
            <BaseErrorState
              class="mt-4"
              title="The calculator is unavailable"
              :message="previewError"
              @retry="fetchSpecData"
            />
          </template>
          <template v-else>
            <p class="mt-2 tabular-nums text-3xl font-semibold tracking-tight text-ink">
              {{ estimatePrice ?? '—' }}
            </p>
            <p v-if="estimateNote" class="mt-2 text-xs leading-5 text-muted">{{ estimateNote }}</p>
            <p class="mt-3 text-xs leading-5 text-muted">
              Your manager confirms the final price inside the Job Ticket. No payment now —
              you only pay after you accept the quote.
            </p>
            <p v-if="preview?.warnings?.length" class="mt-2 text-xs leading-5 text-warning">
              {{ preview.warnings[0] }}
            </p>
            <BaseButton
              class="mt-4 w-full"
              size="lg"
              variant="brand"
              :loading="submitting || artworkUploading"
              @click="submit"
            >
              Create my Job Ticket <ArrowRight :size="16" />
            </BaseButton>
            <p class="mt-2 text-center text-[11px] leading-4 text-muted">
              The same reference follows your quote, payment, artwork, production and delivery.
            </p>
            <p v-if="submitError" class="mt-2 text-center text-xs font-semibold text-danger">
              {{ submitError }}
            </p>
          </template>
        </div>

        <InsetSurface class="p-5">
          <p class="font-bold text-ink">What happens next — on your Job Ticket</p>
          <ol class="mt-3 flex flex-col gap-2.5">
            <li v-for="([title, text], index) in nextSteps" :key="title" class="flex gap-3">
              <span
                class="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-ink text-xs font-bold text-white"
              >{{ index + 1 }}</span>
              <div>
                <p class="text-sm font-semibold text-ink">{{ title }}</p>
                <p class="text-xs leading-5 text-muted">{{ text }}</p>
              </div>
            </li>
          </ol>
        </InsetSurface>
      </div>
    </div>
  </div>
</template>
