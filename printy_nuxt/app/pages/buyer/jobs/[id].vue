<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import StatusBadge from '~/components/shared/StatusBadge.vue'
import JobTicketHeader from '~/components/job-ticket/JobTicketHeader.vue'
import JobTicketStageRail from '~/components/job-ticket/JobTicketStageRail.vue'
import TicketStagePanel from '~/components/job-ticket/TicketStagePanel.vue'
import JobTicketAction from '~/components/job-ticket/JobTicketAction.vue'
import JobTicketTimeline from '~/components/job-ticket/JobTicketTimeline.vue'
import DeliveryTracker from '~/components/artwork/DeliveryTracker.vue'
import TicketPaymentStatus from '~/components/job-ticket/TicketPaymentStatus.vue'
import ArtworkVersionHistory from '~/components/artwork/ArtworkVersionHistory.vue'
import ArtworkUploader from '~/components/artwork/ArtworkUploader.vue'
import MessageThread from '~/components/messaging/MessageThread.vue'
import MessageComposer from '~/components/messaging/MessageComposer.vue'
import PriceBreakdown from '~/components/shared/PriceBreakdown.vue'
import { useJobsStore } from '~/stores/jobs'
import { useArtworkStore } from '~/stores/artwork'
import { useAuthStore } from '~/stores/auth'
import { useToastStore } from '~/stores/toast'
import { useMessagesStore } from '~/stores/messages'
import type { Message } from '~/types'
import { formatKes } from '~/utils/format'

definePageMeta({ layout: 'app', role: 'buyer' })

const route = useRoute()
const reference = computed(() => String(route.params.id ?? ''))

const jobs = useJobsStore()
const artwork = useArtworkStore()
const auth = useAuthStore()
const toast = useToastStore()

const phone = ref('')
const handoverCode = ref('')
const messageBody = ref('')
const sendingMessage = ref(false)

const ticket = computed(() => jobs.current)
const loading = computed(() => jobs.loadingCurrent)
const messages = computed(() => jobs.messages)
const inbox = useMessagesStore()

/**
 * Quote-stage replies written by a manager via `POST /shop/responses/<id>/reply/`
 * are stored with `sender_role='shop'`, which the ticket projection's buyer
 * filter currently excludes. Fold this request's `/client/messages/` rows into
 * the conversation until the backend includes them in `thread`.
 */
const threadMessages = computed<Message[]>(() => {
  const qrId = jobs.quoteRequestId
  const ref = ticket.value?.reference
  const extras = inbox.inbox.filter((row) => {
    const rowQr = Number(row.key.replace(/^qr-/, ''))
    return Boolean((qrId && rowQr === qrId) || (ref && row.ticketHref?.endsWith(`/${ref}`)))
  })
  if (!extras.length) return messages.value
  const seen = new Set(messages.value.map((m) => `${m.sent_at}|${m.body}`))
  const fromInbox: Message[] = extras
    .filter((row) => !seen.has(`${row.received_at}|${row.snippet}`))
    .map((row) => ({
      id: `inbox-${row.id}`,
      conversation: 'ticket',
      sender: {
        id: 0,
        first_name: row.title || 'Your manager',
        last_name: '',
        role: 'manager',
      },
      sender_role: 'manager',
      body: row.snippet,
      attachments: [],
      sent_at: row.received_at,
      read_at: row.read_at ?? null,
      kind: 'message',
    }))
  return [...messages.value, ...fromInbox].sort((a, b) => a.sent_at.localeCompare(b.sent_at))
})

const payment = computed(() => ticket.value?.payment ?? null)
const quote = computed(() => ticket.value?.quote ?? null)

const showPayment = computed(() => ticket.value?.current_stage === 'payment')
const showArtwork = computed(() => ticket.value?.current_stage === 'artwork')
const showDelivery = computed(() => ticket.value?.current_stage === 'delivery')

async function load() {
  await jobs.fetchByReference(reference.value)
  void inbox.refreshInboxSilent('buyer')
  if (ticket.value?.id) {
    try {
      await artwork.fetchVersions(ticket.value.id)
    } catch {
      // Artwork may not exist yet.
    }
  }
}

onMounted(load)
watch(reference, load)

async function initiatePayment() {
  if (!ticket.value) return
  if (!phone.value.trim()) {
    toast.warning('Enter your M-Pesa phone number')
    return
  }
  try {
    await jobs.initiatePayment(ticket.value.id, phone.value.trim())
    toast.info('M-Pesa prompt sent', 'Enter your PIN on the phone. Payment is confirmed only when the backend verifies it.')
    await load()
  } catch (err) {
    toast.error('Payment could not start', (err as Error).message)
  }
}

async function checkPayment() {
  if (!ticket.value) return
  try {
    await jobs.queryPayment(ticket.value.id)
    await load()
  } catch (err) {
    toast.error('Could not check payment', (err as Error).message)
  }
}

async function acceptQuote() {
  if (!quote.value) return
  try {
    await jobs.acceptQuote(quote.value.id, quote.value.legacy_type)
    toast.success('Quote accepted', 'Payment is now due on this ticket.')
    await load()
  } catch (err) {
    toast.error('Could not accept the quote', (err as Error).message)
  }
}

async function confirmReceipt() {
  if (!ticket.value) return
  if (!handoverCode.value.trim()) {
    toast.warning('Enter the handover code your courier asked for')
    return
  }
  try {
    await jobs.performNextAction('confirm_delivery', '', {
      handover_code: handoverCode.value.trim(),
    })
    handoverCode.value = ''
    toast.success('Receipt confirmed', 'Your job is complete and payouts are released.')
  } catch (err) {
    toast.error('Could not confirm receipt', (err as Error).message)
  }
}

async function uploadArtwork(file: File) {
  if (!ticket.value) return
  try {
    await artwork.upload(ticket.value.id, file)
    toast.success('Artwork uploaded', 'Your manager will review it on this ticket.')
    await load()
  } catch (err) {
    toast.error('Upload failed', (err as Error).message)
  }
}

async function sendMessage() {
  if (!ticket.value || !messageBody.value.trim()) return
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

/**
 * The ticket's one next action. Quote acceptance routes to the quote panel,
 * artwork upload to the uploader; everything else goes to the card endpoint
 * with the server's own code.
 */
async function performNextAction() {
  const key = jobs.nextAction?.key
  if (!key || key === 'none') return
  if (key === 'accept_quote') {
    if (quote.value) await acceptQuote()
    return
  }
  if (key === 'upload_artwork') return
  try {
    await jobs.performNextAction(key, '')
    toast.success('Ticket updated')
  } catch (err) {
    toast.error('Action failed', (err as Error).message)
  }
}

const nextAction = computed(() => jobs.nextAction)
</script>

<template>
  <div>
    <div class="mb-4">
      <NuxtLink to="/buyer/jobs" class="text-xs font-semibold text-muted hover:text-brand">
        ← Back to Job Tickets
      </NuxtLink>
    </div>

    <BaseSkeleton v-if="loading" :lines="8" />

    <BaseErrorState
      v-else-if="jobs.error"
      :title="'Ticket unavailable'"
      :message="jobs.error"
      @retry="load"
    />

    <BaseEmptyState
      v-else-if="!ticket"
      title="No ticket loaded"
      message="This reference did not return a Job Ticket."
    >
      <BaseButton size="sm" to="/buyer/jobs">Back to my tickets</BaseButton>
    </BaseEmptyState>

    <div v-else class="space-y-4">
      <JobTicketHeader :ticket="ticket" context="buyer" />

      <JobTicketStageRail :ticket="ticket" />

      <TicketStagePanel :ticket="ticket" />

      <!-- Current action -->
      <JobTicketAction
        :action="nextAction"
        :loading="jobs.actionInProgress"
        @act="performNextAction"
      >
        <p class="mt-3 text-xs text-muted">
          One action at a time — the ticket tells you who is responsible next.
        </p>
      </JobTicketAction>

      <!-- Quote -->
      <RaisedSurface v-if="quote" class="p-4 sm:p-5">
        <div class="flex items-center justify-between">
          <p class="label-caps">Your quote</p>
          <StatusBadge :status="quote.status" />
        </div>
        <h2 class="mt-2 text-base font-bold">{{ quote.item.product }}</h2>
        <p class="text-sm text-ink-2">
          {{ quote.item.quantity }} pcs
          <template v-if="quote.item.size"> · {{ quote.item.size }}</template>
          <template v-if="quote.item.paper"> · {{ quote.item.paper }}</template>
          <template v-if="quote.item.gsm"> {{ quote.item.gsm }}</template>
        </p>
        <div class="mt-4">
          <div class="neu-inset flex items-center justify-between p-4">
            <p class="text-sm font-bold text-ink">Client total</p>
            <p class="text-lg font-bold text-brand">{{ formatKes(quote.financials.client_total) }}</p>
          </div>
          <p class="mt-2 text-[11px] text-muted">
            One price, already inclusive. Your money stays in escrow until you
            confirm delivery.
          </p>
        </div>
        <div v-if="quote.status === 'sent'" class="mt-4 flex flex-wrap gap-2">
          <BaseButton variant="brand" :loading="jobs.actionInProgress" @click="acceptQuote">
            Accept quote · {{ formatKes(quote.financials.client_total) }}
          </BaseButton>
          <BaseButton variant="ghost" :to="`/buyer/jobs/${ticket.reference}`">
            Ask a question first
          </BaseButton>
        </div>
      </RaisedSurface>

      <!-- Payment -->
      <RaisedSurface v-if="showPayment || payment" class="p-4 sm:p-5">
        <div class="flex items-center justify-between">
          <p class="label-caps">Payment</p>
          <StatusBadge :status="payment?.status ?? 'unpaid'" />
        </div>

        <div v-if="payment?.status === 'paid'" class="mt-3">
          <p class="text-sm font-bold text-success">
            Paid · {{ formatKes(payment.amount) }}
          </p>
          <p v-if="payment.mpesa_receipt" class="text-xs text-muted">
            M-Pesa receipt {{ payment.mpesa_receipt }}
          </p>
          <p class="mt-1 text-xs text-muted">
            Verified by Printy. Your manager can now start production.
          </p>
        </div>

        <div v-else class="mt-3">
          <p class="text-sm text-ink-2">
            <template v-if="payment?.status === 'initiated' || payment?.status === 'pending'">
              Payment initiated — it is not complete until Printy verifies it.
            </template>
            <template v-else-if="payment?.status === 'under_review'">
              Your payment is under review by Printy.
            </template>
            <template v-else>Pay the accepted amount with M-Pesa.</template>
          </p>
          <div class="mt-3 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <BaseInput
              v-model="phone"
              label="M-Pesa phone number"
              type="tel"
              placeholder="+254 7xx xxx xxx"
              inputmode="tel"
            />
            <BaseButton
              variant="brand"
              class="self-end"
              :loading="jobs.actionInProgress"
              :disabled="payment?.status === 'under_review'"
              @click="initiatePayment"
            >
              Pay {{ quote ? formatKes(quote.financials.client_total) : '' }}
            </BaseButton>
            <BaseButton
              variant="ghost"
              class="self-end"
              :loading="jobs.actionInProgress"
              @click="checkPayment"
            >
              Check status
            </BaseButton>
          </div>
          <p class="mt-2 text-[11px] text-muted">
            Printy holds the money in custody until you confirm receipt. An STK
            prompt is not a payment.
          </p>
        </div>

        <div class="mt-4 border-t border-line pt-4">
          <TicketPaymentStatus context="buyer" :ticket="ticket" />
        </div>
      </RaisedSurface>

      <!-- Artwork -->
      <RaisedSurface v-if="showArtwork || artwork.versions.length" class="p-4 sm:p-5">
        <p class="label-caps mb-3">Artwork</p>
        <div class="grid gap-4 lg:grid-cols-2">
          <div>
            <h3 class="text-sm font-bold">Your declaration</h3>
            <ul class="mt-2 space-y-2 text-xs text-ink-2">
              <li>• Upload artwork now</li>
              <li>• Your manager already has it</li>
              <li>• You will provide it later</li>
            </ul>
            <p class="mt-2 text-[11px] text-muted">
              A declaration is not an upload. Your manager confirms possession
              before anything is sent to production.
            </p>
            <div class="mt-4">
              <ArtworkUploader
                label="Upload artwork"
                @select="uploadArtwork"
              />
            </div>
          </div>
          <ArtworkVersionHistory
            :versions="artwork.versions"
            :active-id="artwork.active?.id ?? null"
          />
        </div>
      </RaisedSurface>

      <!-- Production — the buyer's simplified view (screen 28) -->
      <RaisedSurface v-if="ticket.current_stage === 'production'" class="p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="label-caps mb-0">Where is my Job Ticket?</p>
          <BaseBadge tone="brand">IN PRODUCTION · {{ ticket.stage_percent }}% COMPLETE</BaseBadge>
        </div>

        <ul class="mt-4 space-y-1.5">
          <li class="flex items-center gap-2 text-xs">
            <span class="flex h-4 w-4 flex-none items-center justify-center rounded-full bg-success text-white"><span class="text-[9px] font-bold">✓</span></span>
            <span class="font-semibold text-ink-2">Order received by printer</span>
            <span class="ml-auto text-[10px] text-label">Done</span>
          </li>
          <li class="flex items-center gap-2 text-xs">
            <span class="flex h-4 w-4 flex-none items-center justify-center rounded-full bg-brand text-white"><span class="text-[8px] font-bold">●</span></span>
            <span class="font-semibold text-brand">Printing in progress</span>
            <span class="ml-auto text-[10px] text-label">Est. {{ ticket.stage_percent }}% this stage</span>
          </li>
          <li class="flex items-center gap-2 text-xs">
            <span class="flex h-4 w-4 flex-none items-center justify-center rounded-full border border-line text-label"><span class="text-[8px]">+</span></span>
            <span class="text-muted">Finishing</span>
            <span class="ml-auto text-[10px] text-label">Queued</span>
          </li>
          <li class="flex items-center gap-2 text-xs">
            <span class="flex h-4 w-4 flex-none items-center justify-center rounded-full border border-line text-label"><span class="text-[8px]">+</span></span>
            <span class="text-muted">Quality check</span>
            <span class="ml-auto text-[10px] text-label">Pending</span>
          </li>
          <li class="flex items-center gap-2 text-xs">
            <span class="flex h-4 w-4 flex-none items-center justify-center rounded-full border border-line text-label"><span class="text-[8px]">+</span></span>
            <span class="text-muted">Ready for dispatch</span>
            <span class="ml-auto text-[10px] text-label">And then delivery</span>
          </li>
        </ul>

        <p class="mt-4 text-xs text-ink-2">
          Production is {{ ticket.stage_percent }}% complete.
          <template v-if="ticket.stages.find((s) => s.key === 'production')?.expected_completion">
            Estimated completion of this run:
            {{ ticket.stages.find((s) => s.key === 'production')?.expected_completion }}
          </template>
          (estimate, not guaranteed).
        </p>
        <InsetSurface class="mt-3 p-3 text-[11px] text-ink-2">
          You see the simplified progress here — your manager coordinates all
          production detail with the shop on this same ticket.
        </InsetSurface>

        <div class="mt-4 border-t border-line pt-4">
          <p class="label-caps mb-2 text-[10px]">Ticket activity</p>
          <JobTicketTimeline :events="jobs.events" />
        </div>
      </RaisedSurface>

      <!-- Delivery -->
      <RaisedSurface v-if="showDelivery" class="p-4 sm:p-5">
        <p class="label-caps mb-3">Delivery</p>
        <DeliveryTracker :ticket="ticket" />
        <div v-if="ticket.delivery" class="mt-4 grid gap-3 sm:grid-cols-2">
          <div class="neu-inset-sm p-3">
            <p class="label-caps">Method</p>
            <p class="mt-1 text-sm font-bold">{{ ticket.delivery.method ?? '—' }}</p>
          </div>
          <div class="neu-inset-sm p-3">
            <p class="label-caps">Receiver</p>
            <p class="mt-1 text-sm font-bold">{{ ticket.delivery.receiver ?? ticket.buyer?.first_name }}</p>
          </div>
        </div>
        <div class="mt-4 border-t border-line pt-4">
          <p class="text-xs text-muted">
            The private handover code is shown only at handover and is never
            printed on the label.
          </p>
          <div class="mt-3 flex flex-wrap gap-2">
            <div class="w-full sm:w-56">
              <BaseInput
                v-model="handoverCode"
                label="Handover code"
                placeholder="e.g. K7-4Q"
              />
            </div>
            <BaseButton
              variant="brand"
              class="self-end"
              :loading="jobs.actionInProgress"
              @click="confirmReceipt"
            >
              I received it
            </BaseButton>
          </div>
        </div>
      </RaisedSurface>

      <!-- Conversation + history -->
      <div class="grid gap-4 lg:grid-cols-2">
        <RaisedSurface class="p-4 sm:p-5">
          <p class="label-caps mb-3">Ticket conversation</p>
          <MessageThread
            :messages="threadMessages"
            :viewer-role="auth.activeRole"
            :loading="sendingMessage"
          />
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
  </div>
</template>
