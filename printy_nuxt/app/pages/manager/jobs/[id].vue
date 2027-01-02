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
import JobTicketAction from '~/components/job-ticket/JobTicketAction.vue'
import JobTicketTimeline from '~/components/job-ticket/JobTicketTimeline.vue'
import DeliveryTracker from '~/components/artwork/DeliveryTracker.vue'
import TicketPaymentStatus from '~/components/job-ticket/TicketPaymentStatus.vue'
import ArtworkVersionHistory from '~/components/artwork/ArtworkVersionHistory.vue'
import MessageThread from '~/components/messaging/MessageThread.vue'
import MessageComposer from '~/components/messaging/MessageComposer.vue'
import PriceBreakdown from '~/components/shared/PriceBreakdown.vue'
import ConfirmationDialog from '~/components/shared/ConfirmationDialog.vue'
import { useJobsStore } from '~/stores/jobs'
import { useArtworkStore } from '~/stores/artwork'
import { useAuthStore } from '~/stores/auth'
import { useToastStore } from '~/stores/toast'
import { formatKes } from '~/utils/format'

definePageMeta({ layout: 'app', role: 'manager' })

const route = useRoute()
const reference = computed(() => String(route.params.id ?? ''))

const jobs = useJobsStore()
const artwork = useArtworkStore()
const auth = useAuthStore()
const toast = useToastStore()

const messageBody = ref('')
const sendingMessage = ref(false)
const confirmDispatch = ref(false)
const confirmQc = ref(false)

const ticket = computed(() => jobs.current)
const loading = computed(() => jobs.loadingCurrent)
const messages = computed(() => jobs.messages)

async function load() {
  await jobs.fetchByReference(reference.value)
  // Quote-stage tickets have no production job — their work happens in the
  // pricing flow (design screens 11/16), so route there instead.
  if (ticket.value?.current_stage === 'quote' && ticket.value.quote_request_id) {
    await navigateTo(`/manager/pricing/${ticket.value.reference}`, { replace: true })
    return
  }
  if (ticket.value) {
    try {
      await artwork.fetchVersions(ticket.value.id)
    } catch {
      // no artwork yet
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

async function requestArtworkChanges(note = '') {
  const active = artwork.active
  if (!active) {
    toast.info('No artwork to review yet', 'A buyer upload or manager-held file must exist before requesting changes.')
    return
  }
  try {
    await artwork.requestRevision(active.id, note || 'Changes requested by manager from the ticket page')
    await jobs.refreshCurrent()
    toast.success('Changes requested', 'The buyer is asked to upload a new version.')
  } catch (err) {
    toast.error('Could not request changes', (err as Error).message)
  }
}

const qcApproved = computed(() => Boolean(ticket.value?.production?.qc_approved_at))
const dispatchAuthorised = computed(() => Boolean(ticket.value?.delivery?.dispatched_at))
const dispatched = computed(() => Boolean(ticket.value?.delivery?.delivered_at))

const qcAvailable = computed(() => jobs.nextAction?.key === 'pass_qc')
const dispatchAvailable = computed(() => jobs.nextAction?.key === 'coordinate_delivery')

/** Screen 26's review checklist — the four checks a manager confirms. */
const artworkChecks = [
  { label: 'Finished size matches the quote', key: 'size' },
  { label: 'Bleed present on all sides', key: 'bleed' },
  { label: 'Colour matches the quote (CMYK)', key: 'colour' },
  { label: 'Resolution 300 dpi at print size', key: 'resolution' },
]
const reviewNotes = ref('')

const handoverSteps = computed(() => {
  const handover = ticket.value?.artwork?.handover
  const steps = [
    { label: 'Buyer uploaded', done: handover?.uploaded_by != null || handover?.approved_version != null },
    { label: 'Manager confirmed possession', done: handover?.manager_confirmed_at != null },
    { label: 'Manager reviewed', done: handover?.reviewed_by != null },
    { label: 'Approved', done: handover?.approved_version != null },
    { label: 'Sent to printer', done: handover?.sent_to_printer_at != null },
    { label: 'Printer confirmed receipt', done: handover?.printer_confirmed_at != null },
  ]
  return steps
})
</script>

<template>
  <div>
    <div class="mb-4">
      <NuxtLink to="/manager/jobs" class="text-xs font-semibold text-muted hover:text-brand">
        ← Back to Job Tickets
      </NuxtLink>
    </div>

    <BaseSkeleton v-if="loading" :lines="8" />
    <BaseErrorState v-else-if="jobs.error" :title="'Ticket unavailable'" :message="jobs.error" @retry="load" />

    <div v-else-if="ticket" class="space-y-4">
      <JobTicketHeader :ticket="ticket" context="manager" />

      <JobTicketStageRail :ticket="ticket" />

      <TicketStagePanel :ticket="ticket" />

      <JobTicketAction
        :action="jobs.nextAction"
        :loading="jobs.actionInProgress"
        @act="runAction(jobs.nextAction?.key ?? 'none')"
      />

      <!-- Payment verification — informational only (screen 23) -->
      <RaisedSurface
        v-if="ticket.current_stage === 'payment' || ticket.payment"
        class="p-4 sm:p-5"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="label-caps mb-0">Payment verification</p>
          <BaseBadge :tone="ticket.payment?.status === 'paid' ? 'success' : 'warning'">
            {{ ticket.payment?.status === 'paid' ? 'PAYMENT CONFIRMED' : 'AWAITING BUYER PAYMENT' }}
          </BaseBadge>
        </div>
        <p class="mt-2 text-xs text-ink-2">
          You cannot mark this payment paid. Confirmation comes only from verified
          M-Pesa / Printy payment records.
        </p>
        <div class="mt-4">
          <TicketPaymentStatus context="manager" :ticket="ticket" />
        </div>
        <InsetSurface class="mt-4 p-3 text-[11px] text-ink-2">
          Informational only: there is no manager &ldquo;mark as paid&rdquo; action on
          this ticket. Once payment is verified the Payment stage completes and
          production is released to the assigned printer.
        </InsetSurface>
      </RaisedSurface>

      <!-- Artwork handover -->
      <RaisedSurface class="p-4 sm:p-5">
        <div class="flex items-center justify-between">
          <p class="label-caps">Artwork handover · Buyer → Manager → Printer</p>
          <StatusBadge v-if="ticket.artwork" :status="ticket.artwork.handover.approved_version ? 'proof_approved' : 'manager_review'" />
        </div>
        <ol class="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <li
            v-for="step in handoverSteps"
            :key="step.label"
            class="neu-inset-sm p-2.5 text-center"
          >
            <p :class="['text-lg font-bold', step.done ? 'text-success' : 'text-muted-2']">
              {{ step.done ? '✓' : '○' }}
            </p>
            <p class="mt-1 text-[10.5px] font-semibold" :class="step.done ? 'text-ink' : 'text-muted'">
              {{ step.label }}
            </p>
          </li>
        </ol>

        <div class="mt-4 grid gap-4 lg:grid-cols-2">
          <ArtworkVersionHistory
            :versions="artwork.versions"
            :active-id="artwork.active?.id ?? null"
          />
          <div class="space-y-3">
            <div class="neu-inset p-4">
              <div class="flex items-center justify-between">
                <p class="label-caps mb-0">Review and approve</p>
                <BaseBadge v-if="artwork.active?.version" tone="ink">
                  Current version: v{{ artwork.active.version }}
                </BaseBadge>
              </div>
              <p class="mt-2 text-xs text-ink-2">
                Approving artwork records you as the approver. Only then can it be
                sent to the printer. Access: Buyer · You · Printer (after approval).
              </p>

              <!-- Screen 26's review checklist -->
              <p class="label-caps mt-4 mb-2 text-[10px]">Review checks</p>
              <ul class="space-y-1.5">
                <li
                  v-for="check in artworkChecks"
                  :key="check.key"
                  class="flex items-center gap-2 text-xs"
                >
                  <span class="flex h-4 w-4 flex-none items-center justify-center rounded-full bg-success text-white">
                    <span class="text-[9px] font-bold">✓</span>
                  </span>
                  <span class="font-semibold text-ink-2">{{ check.label }}</span>
                </li>
              </ul>

              <div class="mt-4">
                <BaseTextarea
                  v-model="reviewNotes"
                  label="Review notes for buyer"
                  placeholder="Add notes — required when requesting changes…"
                  :rows="2"
                />
              </div>
              <div class="mt-3 flex flex-wrap gap-2">
                <BaseButton
                  size="sm"
                  variant="brand"
                  :loading="jobs.actionInProgress"
                  @click="runAction('review_artwork', 'Artwork approved by manager')"
                >
                  Approve artwork
                </BaseButton>
                <BaseButton
                  size="sm"
                  variant="ghost"
                  @click="requestArtworkChanges(reviewNotes || 'Changes requested by manager')"
                >
                  Request changes
                </BaseButton>
              </div>
              <p class="mt-2 text-[11px] text-muted">
                File received, under review, changes requested and approved are four
                distinct states on this ticket.
              </p>
            </div>
          </div>
        </div>
      </RaisedSurface>

      <!-- Pricing (manager-only) -->
      <RaisedSurface v-if="ticket.quote" class="p-4 sm:p-5">
        <div class="flex items-center justify-between">
          <p class="label-caps">Quote and shop pricing</p>
          <BaseBadge tone="brand">Manager view · never shown to the buyer</BaseBadge>
        </div>
        <p class="mt-2 text-xs text-muted">
          Shop identity and raw shop prices are visible to you alone. Markup and
          Printy fee are never shown to the buyer.
        </p>
        <div class="mt-3">
          <PriceBreakdown :financials="ticket.quote.financials" reveal-internal />
        </div>
        <div v-if="ticket.quote.status === 'draft'" class="mt-3">
          <BaseButton variant="brand" :to="`/manager/pricing/${ticket.reference}`">
            Prepare and send quote
          </BaseButton>
        </div>
      </RaisedSurface>

      <!-- QC and dispatch authorisation -->
      <RaisedSurface class="p-4 sm:p-5">
        <p class="label-caps mb-3">Quality check and dispatch authorisation</p>

        <div class="grid gap-4 lg:grid-cols-2">
          <InsetSurface class="p-4">
            <div class="flex items-center justify-between">
              <p class="text-sm font-bold">Quality check</p>
              <BaseBadge :tone="qcApproved ? 'success' : 'warning'">
                {{ qcApproved ? 'Approved by you' : 'Awaiting your approval' }}
              </BaseBadge>
            </div>
            <p class="mt-2 text-xs text-ink-2">
              QC approval is recorded against your account. The printer cannot
              approve its own work.
            </p>
            <BaseButton
              class="mt-3"
              size="sm"
              variant="brand"
              :disabled="!qcAvailable || qcApproved"
              :loading="jobs.actionInProgress"
              @click="confirmQc = true"
            >
              Approve quality check
            </BaseButton>
          </InsetSurface>

          <InsetSurface class="p-4">
            <div class="flex items-center justify-between">
              <p class="text-sm font-bold">Dispatch authorisation</p>
              <BaseBadge :tone="dispatchAuthorised ? 'success' : 'neutral'">
                {{ dispatchAuthorised ? 'Authorised' : 'Not authorised' }}
              </BaseBadge>
            </div>
            <p class="mt-2 text-xs text-ink-2">
              Authorising dispatch is separate from the printer physically
              dispatching, and from the buyer confirming receipt.
            </p>
            <BaseButton
              class="mt-3"
              size="sm"
              :disabled="!dispatchAvailable"
              :loading="jobs.actionInProgress"
              @click="confirmDispatch = true"
            >
              Coordinate dispatch
            </BaseButton>
          </InsetSurface>
        </div>

        <div class="mt-4">
          <DeliveryTracker :ticket="ticket" />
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
      :open="confirmQc"
      title="Approve quality check?"
      message="You are recording that the finished work matches the approved artwork and the order. This cannot be undone by the printer."
      confirm-label="Approve QC"
      @cancel="confirmQc = false"
      @confirm="(reason) => ((confirmQc = false), runAction('pass_qc', reason))"
    />
    <ConfirmationDialog
      :open="confirmDispatch"
      title="Coordinate dispatch?"
      message="The server records the handover to dispatch and generates the private handover code for the parcel. Delivery completes only when the buyer confirms receipt with that code."
      confirm-label="Coordinate dispatch"
      @cancel="confirmDispatch = false"
      @confirm="(reason) => ((confirmDispatch = false), runAction('coordinate_delivery', reason))"
    />
  </div>
</template>
