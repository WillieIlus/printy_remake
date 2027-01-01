<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseSelect from '~/components/ui/BaseSelect.vue'
import BaseTextarea from '~/components/ui/BaseTextarea.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseLoader from '~/components/ui/BaseLoader.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import ManagerCard from '~/components/shared/ManagerCard.vue'
import ArtworkUploader from '~/components/artwork/ArtworkUploader.vue'
import { useQuotesStore } from '~/stores/quotes'
import { useAuthStore } from '~/stores/auth'
import { formatKes } from '~/utils/format'

definePageMeta({ layout: 'default', public: true })

const quotes = useQuotesStore()
const auth = useAuthStore()
const api = useApi()

const products = [
  { value: 'business_cards', label: 'Business Cards', category: 'Marketing print' },
  { value: 'flyers', label: 'Flyers', category: 'Marketing print' },
  { value: 'label_stickers', label: 'Label Stickers / Tictac', category: 'Labels and stickers' },
  { value: 'letterheads', label: 'Letterheads / Conqueror', category: 'Office stationery' },
  { value: 'booklets', label: 'Booklets', category: 'Brochures and booklets' },
  { value: 'large_format', label: 'Large Format', category: 'Signage and banners' },
]

const form = reactive({
  product: 'business_cards',
  quantity: 100,
  size: '90 × 55 mm',
  paper: 'Art Card',
  gsm: '300 gsm',
  colour: 'Full colour',
  sides: 'Double sided',
  lamination: 'Matt lamination',
  corners: 'Square corners',
  location: '',
  note: '',
  artworkDeclaration: 'upload_now' as 'upload_now' | 'manager_has_it' | 'later',
  speed: 'standard',
})

const artworkFile = ref<File | null>(null)
const preview = ref<{
  currency: string
  estimated_total: number
  price_from: number | null
  price_to: number | null
  turnaround: string | null
  breakdown: Array<{ label: string; amount: number }> | null
} | null>(null)
const previewLoading = ref(false)
const previewError = ref<string | null>(null)
const submitting = ref(false)
const submittedRef = ref<string | null>(null)

const managers = computed(() => quotes.managers)
const selectedManagerId = ref<number | null>(null)
const chosenManager = computed(
  () => managers.value.find((m) => m.id === selectedManagerId.value) ?? null,
)

const speedOptions = [
  { value: 'standard', label: 'Standard' },
  { value: 'faster', label: 'Faster' },
  { value: 'fastest', label: 'Fastest' },
]

let previewTimer: ReturnType<typeof setTimeout> | undefined

async function loadPreview() {
  previewLoading.value = true
  previewError.value = null
  try {
    const data = await api.post<Record<string, unknown>>('/calculator/public-preview/', {
      product: form.product,
      quantity: form.quantity,
      size: form.size,
      paper: form.paper,
      gsm: form.gsm,
      colour: form.colour,
      sides: form.sides,
      finishing: [form.lamination, form.corners],
      location: form.location || null,
    })
    preview.value = {
      currency: (data.currency as string) || 'KES',
      estimated_total: (data.estimated_total as number) ?? 0,
      price_from: (data.price_from as number | null) ?? null,
      price_to: (data.price_to as number | null) ?? null,
      turnaround: (data.turnaround as string | null) ?? null,
      breakdown: (data.breakdown as Array<{ label: string; amount: number }>) ?? null,
    }
  } catch (err) {
    previewError.value =
      (err as { message?: string }).message ?? 'The calculator is unavailable right now.'
    preview.value = null
  } finally {
    previewLoading.value = false
  }
}

watch(
  () => ({ ...form }),
  () => {
    // The preview request runs in the browser only: during static generation
    // the debounce timer would fire with no Nuxt instance and no API to call.
    if (!import.meta.client) return
    clearTimeout(previewTimer)
    previewTimer = setTimeout(loadPreview, 350)
  },
  { deep: true, immediate: true },
)

async function loadManagers() {
  try {
    await quotes.fetchManagers()
  } catch {
    // Managers are optional at this step; the error state is handled below.
  }
}

onMounted(loadManagers)

async function submit() {
  submitting.value = true
  try {
    const payload: Record<string, unknown> = {
      product: form.product,
      quantity: form.quantity,
      size: form.size,
      paper: form.paper,
      gsm: form.gsm,
      colour: form.colour,
      sides: form.sides,
      finishing: [form.lamination, form.corners],
      location: form.location || null,
      note: form.note || null,
      artwork_declaration: form.artworkDeclaration,
      manager_public_id: chosenManager.value?.public_id ?? null,
      speed: form.speed,
    }
    const result = await api.post<{ reference: string }>('/intake/submit/', payload)
    submittedRef.value = result.reference ?? null
    if (artworkFile.value && submittedRef.value) {
      const form2 = new FormData()
      form2.append('file', artworkFile.value)
      await api.upload(`/managed-jobs/${submittedRef.value}/files/artwork/`, form2)
    }
    await navigateTo(
      auth.isAuthenticated
        ? `/buyer/jobs/${submittedRef.value}`
        : `/auth/role-selection?created=${submittedRef.value}`,
    )
  } catch (err) {
    previewError.value =
      (err as { message?: string }).message ?? 'Could not create the Job Ticket.'
  } finally {
    submitting.value = false
  }
}

const declarationOptions = [
  { value: 'upload_now', label: 'I have artwork ready to upload' },
  { value: 'manager_has_it', label: 'My manager already has the artwork' },
  { value: 'later', label: 'I will provide artwork later' },
]
</script>

<template>
  <div class="container-page py-8 lg:py-12">
    <div class="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <p class="eyebrow">Live estimate</p>
        <h1 class="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Instant price</h1>
        <p class="mt-2 max-w-xl text-sm text-ink-2">
          Tell us what you need and see a live estimate in seconds. Submitting
          creates one Job Ticket — your manager confirms the final quote inside it.
        </p>

        <RaisedSurface class="mt-6 p-5">
          <p class="label-caps mb-3">Product</p>
          <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <button
              v-for="product in products"
              :key="product.value"
              type="button"
              :class="[
                'rounded-control border p-3 text-left transition',
                form.product === product.value
                  ? 'border-brand bg-brand-soft'
                  : 'border-line bg-surface hover:border-line-2',
              ]"
              @click="form.product = product.value"
            >
              <span class="block text-sm font-bold text-ink">{{ product.label }}</span>
              <span class="block text-[11px] text-muted">{{ product.category }}</span>
            </button>
          </div>

          <div class="mt-5 grid gap-4 sm:grid-cols-2">
            <BaseInput
              v-model.number="form.quantity"
              label="Quantity · number of pieces"
              type="number"
              inputmode="numeric"
              :min="1"
            />
            <BaseSelect
              v-model="form.size"
              label="Size"
              :options="[
                { value: '90 × 55 mm', label: '90 × 55 mm' },
                { value: '85 × 55 mm', label: '85 × 55 mm' },
                { value: 'A5', label: 'A5' },
                { value: 'A4', label: 'A4' },
              ]"
            />
            <BaseSelect
              v-model="form.paper"
              label="Paper"
              :options="[
                { value: 'No preference', label: 'No preference' },
                { value: 'Matt', label: 'Matt' },
                { value: 'Gloss', label: 'Gloss' },
                { value: 'Ivory', label: 'Ivory' },
                { value: 'Art Card', label: 'Art Card' },
                { value: 'Special paper', label: 'Special paper' },
              ]"
            />
            <BaseSelect
              v-model="form.gsm"
              label="Paper weight"
              :options="[
                { value: 'No preference', label: 'No preference' },
                { value: '250 gsm', label: '250 gsm' },
                { value: '300 gsm', label: '300 gsm' },
                { value: '350 gsm', label: '350 gsm' },
                { value: 'Custom GSM', label: 'Custom GSM' },
              ]"
            />
            <BaseSelect
              v-model="form.colour"
              label="Colour"
              :options="[
                { value: 'Full colour', label: 'Full colour' },
                { value: 'Black only', label: 'Black only' },
              ]"
            />
            <BaseSelect
              v-model="form.sides"
              label="Sides"
              :options="[
                { value: 'Single sided', label: 'Single sided' },
                { value: 'Double sided', label: 'Double sided' },
              ]"
            />
            <BaseSelect
              v-model="form.lamination"
              label="Cover finish"
              :options="[
                { value: 'No lamination', label: 'No lamination' },
                { value: 'Gloss lamination', label: 'Gloss lamination' },
                { value: 'Matt lamination', label: 'Matt lamination' },
              ]"
            />
            <BaseSelect
              v-model="form.corners"
              label="Corners"
              :options="[
                { value: 'Square corners', label: 'Square corners' },
                { value: 'Round corners', label: 'Round corners' },
              ]"
            />
          </div>

          <div class="mt-5">
            <BaseInput
              v-model="form.location"
              label="Delivery / collection location"
              placeholder="e.g. Westlands, weekday morning"
            />
          </div>

          <div class="mt-5">
            <p class="label-caps mb-2">Artwork</p>
            <div class="space-y-2">
              <label
                v-for="option in declarationOptions"
                :key="option.value"
                :class="[
                  'flex cursor-pointer items-start gap-3 rounded-control border p-3',
                  form.artworkDeclaration === option.value
                    ? 'border-brand bg-brand-soft'
                    : 'border-line bg-surface',
                ]"
              >
                <input
                  v-model="form.artworkDeclaration"
                  type="radio"
                  name="artwork-declaration"
                  :value="option.value"
                  class="mt-1 accent-brand"
                />
                <span class="text-sm font-semibold text-ink">{{ option.label }}</span>
              </label>
            </div>
            <p class="mt-2 text-[11px] text-muted">
              Saying your manager already has the artwork is a declaration, not an
              upload — they will confirm possession on the ticket.
            </p>
            <div v-if="form.artworkDeclaration === 'upload_now'" class="mt-3">
              <ArtworkUploader
                label="Upload artwork"
                hint="PDF, AI, PNG or JPG — print-ready files preferred."
                @select="artworkFile = $event"
              />
            </div>
          </div>

          <div class="mt-5">
            <BaseTextarea
              v-model="form.note"
              label="Note for your manager"
              :rows="3"
              placeholder="Anything else your manager should know…"
            />
          </div>
        </RaisedSurface>
      </div>

      <div class="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <RaisedSurface class="p-5">
          <div class="flex items-center justify-between">
            <p class="label-caps">Estimated buyer price</p>
            <BaseLoader v-if="previewLoading" :size="16" label="Updating estimate" />
          </div>
          <p class="mt-2 text-3xl font-bold text-brand">
            {{ preview ? formatKes(preview.estimated_total) : '—' }}
          </p>
          <p v-if="preview?.turnaround" class="mt-1 text-xs font-semibold text-ink-2">
            Turnaround: {{ preview.turnaround }}
          </p>

          <div v-if="preview?.breakdown?.length" class="mt-4 space-y-1.5 border-t border-line pt-3">
            <div
              v-for="row in preview.breakdown"
              :key="row.label"
              class="flex justify-between text-xs"
            >
              <span class="text-muted">{{ row.label }}</span>
              <span class="font-semibold">{{ formatKes(row.amount) }}</span>
            </div>
          </div>

          <BaseErrorState
            v-if="previewError"
            class="mt-3"
            title="Estimate unavailable"
            :message="previewError"
            @retry="loadPreview"
          />

          <div class="mt-4 border-t border-line pt-4">
            <p class="label-caps mb-2">Choose your turnaround</p>
            <div class="space-y-2">
              <label
                v-for="option in speedOptions"
                :key="option.value"
                :class="[
                  'flex items-center justify-between rounded-control border p-3',
                  form.speed === option.value ? 'border-brand bg-brand-soft' : 'border-line bg-surface',
                ]"
              >
                <span class="flex items-center gap-2 text-sm font-semibold">
                  <input v-model="form.speed" type="radio" name="speed" :value="option.value" class="accent-brand" />
                  {{ option.label }}
                </span>
                <span class="text-xs font-bold text-brand">
                  {{ preview ? formatKes(preview.estimated_total) : '—' }}
                </span>
              </label>
            </div>
          </div>

          <BaseButton
            variant="brand"
            size="lg"
            block
            class="mt-5"
            :loading="submitting"
            :disabled="!preview"
            @click="submit"
          >
            Create Job Ticket
          </BaseButton>
          <p class="mt-2 text-center text-[11px] text-muted">
            You only pay after you accept the quote.
          </p>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <div class="flex items-center justify-between">
            <p class="label-caps">Verified managers</p>
            <BaseBadge tone="brand">Based on your spec</BaseBadge>
          </div>
          <p class="mt-2 text-xs text-muted">
            Pick who runs your Job Ticket — the orange corner tab marks our
            recommendation.
          </p>
          <div v-if="managers.length" class="mt-4 space-y-3">
            <ManagerCard
              v-for="manager in managers"
              :key="manager.id"
              :manager="{ ...manager, chosen: selectedManagerId === manager.id }"
              selectable
              @choose="selectedManagerId = manager.id"
            />
          </div>
          <p v-else class="mt-4 text-xs text-muted">
            Managers will appear once the estimate is available.
          </p>
        </RaisedSurface>
      </div>
    </div>
  </div>
</template>
