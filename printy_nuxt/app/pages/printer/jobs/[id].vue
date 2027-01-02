<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import StatusBadge from '~/components/shared/StatusBadge.vue'
import JobTicketHeader from '~/components/job-ticket/JobTicketHeader.vue'
import JobTicketStageRail from '~/components/job-ticket/JobTicketStageRail.vue'
import TicketStagePanel from '~/components/job-ticket/TicketStagePanel.vue'
import TicketPaymentStatus from '~/components/job-ticket/TicketPaymentStatus.vue'
import JobTicketAction from '~/components/job-ticket/JobTicketAction.vue'
import JobTicketActivity from '~/components/job-ticket/JobTicketActivity.vue'
import JobTicketTimeline from '~/components/job-ticket/JobTicketTimeline.vue'
import DeliveryTracker from '~/components/artwork/DeliveryTracker.vue'
import ArtworkVersionHistory from '~/components/artwork/ArtworkVersionHistory.vue'
import MessageThread from '~/components/messaging/MessageThread.vue'
import MessageComposer from '~/components/messaging/MessageComposer.vue'
import ConfirmationDialog from '~/components/shared/ConfirmationDialog.vue'
import { useJobsStore } from '~/stores/jobs'
import { useArtworkStore } from '~/stores/artwork'
import { useAuthStore } from '~/stores/auth'
import { useToastStore } from '~/stores/toast'

definePageMeta({ layout: 'app', role: 'printer' })

const route = useRoute()
const reference = computed(() => String(route.params.id ?? ''))

const jobs = useJobsStore()
const artwork = useArtworkStore()
const auth = useAuthStore()
const toast = useToastStore()

const confirmDispatch = ref(false)
const trackingRef = ref('')
const messageBody = ref('')
const sendingMessage = ref(false)

const ticket = computed(() => jobs.current)
const loading = computed(() => jobs.loadingCurrent)
const messages = computed(() => jobs.messages)

async function load() {
  await jobs.fetchByReference(reference.value)
  if (ticket.value) {
    try {
      await artwork.fetchVersions(ticket.value.id)
    } catch {
      // none
    }
  }
}

onMounted(load)
watch(reference, load)

async function runAction(code: string, note = '') {
  try {
    await jobs.performNextAction(code, note)
    toast.success('Ticket updated')
  } catch (err) {
    toast.error('Action failed', (err as Error).message)
  }
}

async function dispatch() {
  if (!ticket.value) return
  try {
    // The server generates the private handover code; the courier ref is a
    // note only. Dispatch completes when the buyer confirms receipt.
    const note = trackingRef.value.trim()
      ? `Physically dispatched by printer · Ref ${trackingRef.value.trim()}`
      : 'Physically dispatched by printer'
    await jobs.performNextAction('mark_dispatched', note, { handover_code: '' })
    confirmDispatch.value = false
    toast.success('Marked as dispatched', 'The buyer is notified. Delivery completes when they confirm receipt.')
  } catch (err) {
    toast.error('Could not dispatch', (err as Error).message)
  }
}

async function sendMessage() {
  if (!ticket.value) return
  sendingMessage.value = true
  try {
    await jobs.sendMessage(messageBody.value)
    messageBody.value = ''
    toast.success('Message sent')
  } catch (err) {
    toast.error('Message not sent', (err as Error).message)
  } finally {
    sendingMessage.value = false
  }
}

const activities = computed(() => ticket.value?.production?.activities ?? [])
const canDispatch = computed(() => jobs.nextAction?.key === 'mark_dispatched')
const canAdvance = computed(() => jobs.nextAction?.key === 'advance_production')
const dispatched = computed(() => Boolean(ticket.value?.delivery?.dispatched_at))

const instructions = computed(() => {
  const specs = ticket.value?.specifications ?? {}
  return [
    { label: 'Quantity', value: `${ticket.value?.quantity ?? '—'} pcs` },
    { label: 'Item', value: String(specs.product ?? '—') },
    { label: 'Spec summary', value: String(specs.summary ?? '—') },
    { label: 'Manager', value: ticket.value?.manager?.first_name ? `Via ${ticket.value.manager.first_name} ${ticket.value.manager.last_name}`.trim() : '—' },
    { label: 'Due', value: ticket.value?.due_date ?? '—' },
  ]
})
</script>

<template>
  <div>
    <div class="mb-4">
      <NuxtLink to="/printer/jobs" class="text-xs font-semibold text-muted hover:text-brand">
        ← Back to Job Tickets
      </NuxtLink>
    </div>

    <BaseSkeleton v-if="loading" :lines="8" />
    <BaseErrorState v-else-if="jobs.error" :title="'Ticket unavailable'" :message="jobs.error" @retry="load" />

    <div v-else-if="ticket" class="space-y-4">
      <JobTicketHeader :ticket="ticket" context="printer" />

      <JobTicketStageRail :ticket="ticket" />

      <TicketStagePanel :ticket="ticket" />

      <JobTicketAction
        :action="jobs.nextAction"
        :loading="jobs.actionInProgress"
        @act="runAction(jobs.nextAction?.key ?? 'none')"
      />

      <!-- Production instructions -->
      <RaisedSurface class="p-4 sm:p-5">
        <p class="label-caps mb-3">Production instructions</p>
        <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div v-for="row in instructions" :key="row.label" class="neu-inset-sm p-3">
            <dt class="text-[10.5px] font-bold uppercase tracking-[0.6px] text-muted">{{ row.label }}</dt>
            <dd class="mt-1 text-sm font-bold text-ink">{{ row.value }}</dd>
          </div>
        </dl>
        <p class="mt-3 text-[11px] text-muted">
          Approved artwork is attached below. You never see manager markup or
          Printy fees.
        </p>
      </RaisedSurface>

      <!-- Artwork -->
      <RaisedSurface class="p-4 sm:p-5">
        <div class="flex items-center justify-between">
          <p class="label-caps">Approved artwork</p>
          <BaseBadge v-if="artwork.active" tone="success">Print-ready</BaseBadge>
        </div>
        <div class="mt-3">
          <ArtworkVersionHistory
            :versions="artwork.versions"
            :active-id="artwork.active?.id ?? null"
          />
        </div>
        <div class="mt-3 flex flex-wrap gap-2">
          <BaseButton v-if="canAdvance" size="sm" variant="ghost" @click="runAction('advance_production', 'Artwork checked')">
            Confirm artwork checked
          </BaseButton>
        </div>
      </RaisedSurface>

      <!-- Production workflow -->
      <!-- Production release status — payment stage (screen 24) -->
      <RaisedSurface v-if="ticket.current_stage === 'payment'" class="p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="label-caps mb-0">Production release status</p>
          <BaseBadge tone="warning">AWAITING PAYMENT CONFIRMATION</BaseBadge>
        </div>
        <p class="mt-2 text-xs text-ink-2">
          Work is not released yet. Production starts only after the buyer&rsquo;s
          payment is verified and your manager releases this assignment to you.
        </p>
        <div class="mt-4">
          <TicketPaymentStatus context="printer" :ticket="ticket" />
        </div>
      </RaisedSurface>

      <JobTicketActivity
        :activities="activities"
        note="Quality check is recorded by the manager — you cannot approve your own QC."
      />

      <!-- Dispatch -->
      <RaisedSurface class="p-4 sm:p-5">
        <div class="flex items-center justify-between">
          <p class="label-caps">Dispatch</p>
          <StatusBadge v-if="dispatched" status="ready" />
        </div>
        <DeliveryTracker :ticket="ticket" />

        <div class="mt-4 border-t border-line pt-4">
          <p class="text-xs text-muted">
            Dispatch only after your manager coordinates it. Authorisation, physical
            dispatch and the buyer's receipt confirmation are three separate
            recorded events.
          </p>
          <InsetSurface class="mt-3 p-3 text-[11px] text-ink-2">
            The JT reference on the label is a tracking reference only — it is not a
            delivery secret. The buyer confirms receipt with their private code,
            which is never printed on the parcel label or QR.
          </InsetSurface>
          <div v-if="canDispatch" class="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
            <input
              v-model="trackingRef"
              class="neu-inset h-11 px-3.5 text-base text-ink placeholder:text-muted-2 focus:outline-none focus:ring-2 focus:ring-brand/40"
              placeholder="Add tracking ref (optional)"
              aria-label="Tracking reference"
            />
            <BaseButton variant="brand" :loading="jobs.actionInProgress" @click="confirmDispatch = true">
              Mark as dispatched
            </BaseButton>
          </div>
          <p v-else-if="dispatched" class="mt-3 text-sm font-semibold text-success">
            Handed over. Waiting on the buyer to confirm receipt.
          </p>
          <p v-else class="mt-3 text-sm font-semibold text-brand">
            Awaiting manager dispatch coordination.
          </p>
        </div>
      </RaisedSurface>

      <div class="grid gap-4 lg:grid-cols-2">
        <RaisedSurface class="p-4 sm:p-5">
          <p class="label-caps mb-3">Ticket conversation</p>
          <MessageThread :messages="messages" :viewer-role="auth.activeRole" />
          <div class="mt-4">
            <MessageComposer
              :sending="sendingMessage"
              :disabled="!ticket.id"
              @send="(body) => ((messageBody = body), sendMessage())"
            />
            <p v-if="!ticket.id" class="mt-2 text-[11px] text-muted">
              Messaging opens once this request becomes a Job Ticket — quote-stage
              replies continue through the quote itself.
            </p>
          </div>
        </RaisedSurface>
        <RaisedSurface class="p-4 sm:p-5">
          <p class="label-caps mb-3">Ticket history</p>
          <JobTicketTimeline :events="jobs.events" />
        </RaisedSurface>
      </div>
    </div>

    <ConfirmationDialog
      :open="confirmDispatch"
      title="Mark as dispatched?"
      message="Record only the physical handover. You did not authorise this dispatch, and the private handover code is never printed on the label."
      confirm-label="Mark dispatched"
      @cancel="confirmDispatch = false"
      @confirm="dispatch"
    />
  </div>
</template>
