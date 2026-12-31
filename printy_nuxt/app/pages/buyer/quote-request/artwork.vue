<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import ArtworkUploader from '~/components/artwork/ArtworkUploader.vue'
import ArtworkVersionHistory from '~/components/artwork/ArtworkVersionHistory.vue'
import { useArtworkStore } from '~/stores/artwork'
import { useJobsStore } from '~/stores/jobs'
import { useToastStore } from '~/stores/toast'

definePageMeta({ layout: 'app', role: 'buyer' })

const route = useRoute()
const reference = computed(() => String(route.query.ticket ?? ''))
const artwork = useArtworkStore()
const jobs = useJobsStore()
const toast = useToastStore()

const declaration = ref<'upload_now' | 'manager_has_it' | 'later'>('upload_now')
const ticketId = ref<number | null>(null)

onMounted(async () => {
  if (!reference.value) return
  await jobs.fetchByReference(reference.value)
  if (jobs.current) {
    ticketId.value = jobs.current.id
    try {
      await artwork.fetchVersions(jobs.current.id)
    } catch {
      // no artwork yet
    }
  }
})

async function upload(file: File) {
  if (!ticketId.value) return
  try {
    await artwork.upload(ticketId.value, file)
    toast.success('Artwork uploaded')
    await artwork.fetchVersions(ticketId.value)
  } catch (err) {
    toast.error('Upload failed', (err as Error).message)
  }
}

async function declare(value: 'upload_now' | 'manager_has_it' | 'later') {
  declaration.value = value
  if (!ticketId.value) return
  try {
    await jobs.respondArtworkConfirmation(ticketId.value, value !== 'later', value)
    toast.success('Declaration recorded', 'Your manager can now see it on the ticket.')
  } catch (err) {
    toast.error('Could not record the declaration', (err as Error).message)
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <h1 class="text-2xl font-bold tracking-tight">Artwork for your Job Ticket</h1>
    <p class="mt-1.5 text-sm text-muted">
      These three choices are different. Only one of them puts a file on the
      ticket.
    </p>

    <div class="mt-6 grid gap-4 md:grid-cols-3">
      <button
        v-for="option in [
          { key: 'upload_now', title: 'Upload now', body: 'A file is attached to the ticket.' },
          { key: 'manager_has_it', title: 'Manager has it', body: 'A declaration, not a file. They confirm possession.' },
          { key: 'later', title: 'Provide later', body: 'No file yet. The Artwork stage stays open.' },
        ]"
        :key="option.key"
        type="button"
        :class="[
          'rounded-card border p-4 text-left transition',
          declaration === option.key ? 'border-brand bg-brand-soft' : 'border-line bg-surface hover:border-line-2',
        ]"
        @click="declare(option.key as 'upload_now' | 'manager_has_it' | 'later')"
      >
        <BaseBadge v-if="declaration === option.key" tone="brand">Selected</BaseBadge>
        <h2 class="mt-2 text-sm font-bold">{{ option.title }}</h2>
        <p class="mt-1 text-xs text-ink-2">{{ option.body }}</p>
      </button>
    </div>

    <RaisedSurface class="mt-6 p-5">
      <ArtworkUploader
        v-if="declaration === 'upload_now'"
        label="Upload artwork"
        hint="PDF, AI, PNG or JPG — print-ready files preferred. 50 MB max."
        @select="upload"
      />
      <InsetSurface v-else class="p-4 text-sm text-ink-2">
        <template v-if="declaration === 'manager_has_it'">
          You told your manager they already hold the artwork. They will confirm
          possession, and only then send it to production.
        </template>
        <template v-else>
          You will provide artwork later. The Artwork stage stays open until a
          file is uploaded and approved.
        </template>
      </InsetSurface>
    </RaisedSurface>

    <RaisedSurface class="mt-4 p-5">
      <ArtworkVersionHistory
        :versions="artwork.versions"
        :active-id="artwork.active?.id ?? null"
      />
    </RaisedSurface>

    <div class="mt-4 flex justify-end">
      <BaseButton variant="brand" :to="`/buyer/jobs/${reference}`">Back to the ticket</BaseButton>
    </div>
  </div>
</template>
