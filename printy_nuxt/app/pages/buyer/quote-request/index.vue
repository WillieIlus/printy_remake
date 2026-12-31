<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseSelect from '~/components/ui/BaseSelect.vue'
import BaseTextarea from '~/components/ui/BaseTextarea.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import ArtworkUploader from '~/components/artwork/ArtworkUploader.vue'
import ManagerCard from '~/components/shared/ManagerCard.vue'
import { useQuotesStore } from '~/stores/quotes'
import { useToastStore } from '~/stores/toast'

definePageMeta({ layout: 'app', role: 'buyer' })

const quotes = useQuotesStore()
const toast = useToastStore()

const form = reactive({
  product: 'business_cards',
  quantity: 100,
  size: '90 × 55 mm',
  paper: 'Art Card',
  gsm: '300 gsm',
  colour: 'Full colour',
  sides: 'Double sided',
  finishing: 'Matt lamination',
  location: '',
  note: '',
  artworkDeclaration: 'upload_now' as 'upload_now' | 'manager_has_it' | 'later',
})

const file = ref<File | null>(null)
const selectedManager = ref<number | null>(null)
const submitting = computed(() => quotes.submitting)

onMounted(() => quotes.fetchManagers())

async function submit() {
  const publicId =
    quotes.managers.find((m) => m.id === selectedManager.value)?.public_id ?? null
  try {
    const result = await quotes.submitRequest({
      title: `${form.product} · ${form.quantity} pcs`,
      selected_manager_public_id: publicId,
      manager_selection_mode: publicId ? 'client_selected' : 'printy_auto',
      calculator_inputs_snapshot: {
        product_type: form.product,
        quantity: form.quantity,
        size_label: form.size,
        paper_label: form.paper,
        gsm: form.gsm,
        color_mode: form.colour,
        sides: form.sides,
        finishing: [form.finishing],
      },
      request_details_snapshot: {
        artwork_declaration: form.artworkDeclaration,
        location: form.location || null,
        note: form.note || null,
      },
    })
    toast.success('Request sent', 'Your manager will prepare a quote on the Job Ticket.')
    await navigateTo(`/buyer/jobs/${result.intake_reference}`)
  } catch (err) {
    toast.error('Could not send the request', (err as Error).message)
  }
}

const declarationOptions = [
  { value: 'upload_now', label: 'Upload artwork now' },
  { value: 'manager_has_it', label: 'My manager already has the artwork' },
  { value: 'later', label: 'I will provide artwork later' },
]
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <h1 class="text-2xl font-bold tracking-tight">New quote request</h1>
    <p class="mt-1.5 text-sm text-muted">
      Describe the job. Your manager confirms the final price inside one Job
      Ticket.
    </p>

    <BaseErrorState
      v-if="quotes.error"
      class="mt-4"
      :title="'Could not load managers'"
      :message="quotes.error"
      @retry="quotes.fetchManagers()"
    />

    <RaisedSurface class="mt-6 p-5">
      <div class="grid gap-4 sm:grid-cols-2">
        <BaseSelect
          v-model="form.product"
          label="Product"
          :options="[
            { value: 'business_cards', label: 'Business Cards' },
            { value: 'flyers', label: 'Flyers' },
            { value: 'label_stickers', label: 'Label Stickers' },
            { value: 'letterheads', label: 'Letterheads' },
            { value: 'booklets', label: 'Booklets' },
            { value: 'large_format', label: 'Large Format' },
          ]"
        />
        <BaseInput v-model.number="form.quantity" label="Quantity" type="number" inputmode="numeric" />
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
            { value: 'Matt', label: 'Matt' },
            { value: 'Gloss', label: 'Gloss' },
            { value: 'Ivory', label: 'Ivory' },
            { value: 'Art Card', label: 'Art Card' },
          ]"
        />
        <BaseSelect
          v-model="form.gsm"
          label="Paper weight"
          :options="[
            { value: '250 gsm', label: '250 gsm' },
            { value: '300 gsm', label: '300 gsm' },
            { value: '350 gsm', label: '350 gsm' },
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
          v-model="form.finishing"
          label="Finishing"
          :options="[
            { value: 'No lamination', label: 'No lamination' },
            { value: 'Gloss lamination', label: 'Gloss lamination' },
            { value: 'Matt lamination', label: 'Matt lamination' },
            { value: 'Round corners', label: 'Round corners' },
          ]"
        />
      </div>

      <div class="mt-4">
        <BaseInput v-model="form.location" label="Delivery location" placeholder="Westlands, Nairobi" />
      </div>
      <div class="mt-4">
        <BaseTextarea v-model="form.note" label="Note for your manager" :rows="3" />
      </div>

      <div class="mt-4">
        <p class="label-caps mb-2">Artwork</p>
        <div class="space-y-2">
          <label
            v-for="option in declarationOptions"
            :key="option.value"
            :class="[
              'flex cursor-pointer items-center gap-3 rounded-control border p-3',
              form.artworkDeclaration === option.value ? 'border-brand bg-brand-soft' : 'border-line',
            ]"
          >
            <input v-model="form.artworkDeclaration" type="radio" name="declaration" :value="option.value" class="accent-brand" />
            <span class="text-sm font-semibold">{{ option.label }}</span>
          </label>
        </div>
        <div v-if="form.artworkDeclaration === 'upload_now'" class="mt-3">
          <ArtworkUploader label="Upload artwork" @select="file = $event" />
        </div>
      </div>

      <div class="mt-5 flex justify-end">
        <BaseButton variant="brand" :loading="submitting" @click="submit">
          Send quote request
        </BaseButton>
      </div>
    </RaisedSurface>

    <RaisedSurface class="mt-4 p-5">
      <p class="label-caps mb-3">Choose your manager</p>
      <div v-if="quotes.managers.length" class="grid gap-3 sm:grid-cols-2">
        <ManagerCard
          v-for="manager in quotes.managers"
          :key="manager.id"
          :manager="{ ...manager, chosen: selectedManager === manager.id }"
          selectable
          @choose="selectedManager = manager.id"
        />
      </div>
      <p v-else class="text-xs text-muted">
        Manager recommendations appear once your request is priced.
      </p>
    </RaisedSurface>
  </div>
</template>
