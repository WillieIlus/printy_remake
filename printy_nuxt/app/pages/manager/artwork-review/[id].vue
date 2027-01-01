<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import ArtworkVersionHistory from '~/components/artwork/ArtworkVersionHistory.vue'
import ArtworkUploader from '~/components/artwork/ArtworkUploader.vue'
import { useArtworkStore } from '~/stores/artwork'
import { useJobsStore } from '~/stores/jobs'
import { useToastStore } from '~/stores/toast'

definePageMeta({ layout: 'app', role: 'manager' })

const route = useRoute()
const reference = computed(() => String(route.params.id ?? ''))

const artwork = useArtworkStore()
const jobs = useJobsStore()
const toast = useToastStore()

const ticket = computed(() => jobs.current)

async function load() {
  await jobs.fetchByReference(reference.value)
  if (ticket.value) {
    try {
      await artwork.fetchVersions(ticket.value.id)
    } catch {
      // none yet
    }
  }
}

onMounted(load)

async function upload(file: File) {
  if (!ticket.value) return
  try {
    await artwork.uploadProof(ticket.value.id, file)
    toast.success('Proof uploaded')
    await artwork.fetchVersions(ticket.value.id)
  } catch (err) {
    toast.error('Upload failed', (err as Error).message)
  }
}

async function approve() {
  if (!ticket.value) return
  try {
    await jobs.performNextAction('review_artwork', 'Approved by manager')
    toast.success('Artwork approved and sent to the printer')
  } catch (err) {
    toast.error('Could not approve', (err as Error).message)
  }
}

async function requestChanges() {
  if (!ticket.value) return
  try {
    await jobs.performNextAction('upload_artwork', 'Changes requested')
    toast.info('Changes requested', 'The buyer is notified on the ticket.')
  } catch (err) {
    toast.error('Could not request changes', (err as Error).message)
  }
}
</script>

<template>
  <div>
    <div class="mb-4">
      <NuxtLink to="/manager" class="text-xs font-semibold text-muted hover:text-brand">
        ← Back to work queue
      </NuxtLink>
    </div>

    <h1 class="text-2xl font-bold tracking-tight">Artwork review</h1>
    <p class="mt-1.5 text-sm text-muted">
      Review the file, upload a proof if needed, then approve the version that
      goes to production.
    </p>

    <BaseSkeleton v-if="jobs.loadingCurrent" :lines="5" />
    <BaseErrorState
      v-else-if="jobs.error"
      class="mt-4"
      :title="'Ticket unavailable'"
      :message="jobs.error"
      @retry="load"
    />

    <div v-else-if="ticket" class="mt-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
      <RaisedSurface class="p-5">
        <p class="label-caps mb-3">Versions</p>
        <ArtworkVersionHistory
          :versions="artwork.versions"
          :active-id="artwork.active?.id ?? null"
        />
        <p v-if="artwork.sentToPrinter" class="mt-3 text-xs text-brand">
          An earlier version was already sent to the printer. Replacing it does not
          remove that history — the new version becomes the active production
          version.
        </p>
      </RaisedSurface>

      <div class="space-y-4">
        <RaisedSurface class="p-5">
          <p class="label-caps mb-3">Upload a proof</p>
          <ArtworkUploader
            label="Upload proof"
            hint="A proof is not approval. Approve explicitly below."
            @select="upload"
          />
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <div class="flex items-center justify-between">
            <p class="label-caps">Decision</p>
            <BaseBadge :tone="ticket.artwork?.handover.approved_version ? 'success' : 'warning'">
              {{ ticket.artwork?.handover.approved_version ? 'Approved' : 'Awaiting review' }}
            </BaseBadge>
          </div>
          <p class="mt-2 text-xs text-ink-2">
            Approval records you as the approver and sends the approved version to
            the printer. The printer cannot approve artwork on your behalf.
          </p>
          <div class="mt-3 flex flex-wrap gap-2">
            <BaseButton variant="brand" :loading="jobs.actionInProgress" @click="approve">
              Approve artwork
            </BaseButton>
            <BaseButton variant="ghost" :loading="jobs.actionInProgress" @click="requestChanges">
              Request changes
            </BaseButton>
          </div>
        </RaisedSurface>
      </div>
    </div>
  </div>
</template>
