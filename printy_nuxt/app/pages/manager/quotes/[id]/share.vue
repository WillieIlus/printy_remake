<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import { useQuotesStore } from '~/stores/quotes'
import { useToastStore } from '~/stores/toast'
import { formatKes } from '~/utils/format'

definePageMeta({ layout: 'app', role: 'manager' })

const route = useRoute()
const id = computed(() => String(route.params.id ?? ''))
const toast = useToastStore()
const quotes = useQuotesStore()

const loading = ref(true)
const error = ref<string | null>(null)
const record = ref<Record<string, unknown> | null>(null)

function num(key: string): number {
  const value = record.value?.[key]
  return value == null || value === '' ? 0 : Number(value)
}

const clientPrice = computed(() => num('client_price'))
const printerPrice = computed(() => num('printer_price'))
const markupAmount = computed(() => num('markup_amount'))
const printyFee = computed(() => num('printy_fee'))
const shareLink = computed(() => (record.value?.link as string | null) ?? null)
const shareMessage = computed(() => (record.value?.share_message as string | null) ?? null)
const status = computed(() => String(record.value?.status ?? 'pending').replace(/_/g, ' '))

async function load() {
  loading.value = true
  error.value = null
  try {
    record.value = await quotes.fetchManagerQuote(id.value)
  } catch (err) {
    error.value = (err as Error).message ?? 'Could not load the quote.'
  } finally {
    loading.value = false
  }
}

onMounted(load)

async function copyLink() {
  const link = shareLink.value
  if (!link) return
  try {
    await navigator.clipboard.writeText(link)
    toast.success('Link copied')
  } catch {
    toast.error('Copy failed', 'Copy the link from the address bar.')
  }
}

async function copyMessage() {
  const message = shareMessage.value
  if (!message) return
  try {
    await navigator.clipboard.writeText(message)
    toast.success('Message copied')
  } catch {
    toast.error('Copy failed', 'Copy the message text manually.')
  }
}
</script>

<template>
  <div class="mx-auto max-w-2xl">
    <h1 class="text-2xl font-bold tracking-tight">Quote share</h1>
    <p class="mt-1.5 text-sm text-muted">
      The same Job Ticket the buyer opens. They see one price — never the shop
      cost, your markup or the Printy fee.
    </p>

    <BaseSkeleton v-if="loading" class="mt-6" :lines="5" />
    <BaseErrorState v-else-if="error" class="mt-6" title="Quote unavailable" :message="error" @retry="load" />

    <RaisedSurface v-else-if="record" class="mt-6 p-5 sm:p-6">
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-xs font-bold text-brand">Quote #{{ record.id }}</p>
          <h2 class="mt-1 text-xl font-bold capitalize">{{ status }}</h2>
        </div>
        <BaseBadge :tone="status === 'sent' || status === 'viewed' ? 'brand' : 'neutral'">{{ status }}</BaseBadge>
      </div>

      <div class="neu-inset mt-4 p-4">
        <p class="label-caps mb-3">Internal split (never shown to the buyer)</p>
        <dl class="space-y-2 text-sm">
          <div class="flex items-center justify-between">
            <dt class="text-ink-2">Shop production</dt>
            <dd class="font-semibold">{{ formatKes(printerPrice) }}</dd>
          </div>
          <div class="flex items-center justify-between">
            <dt class="text-ink-2">Your markup</dt>
            <dd class="font-semibold">{{ formatKes(markupAmount) }}</dd>
          </div>
          <div class="flex items-center justify-between">
            <dt class="text-muted">Printy fee</dt>
            <dd class="font-semibold text-muted">{{ formatKes(printyFee) }}</dd>
          </div>
          <div class="flex items-center justify-between border-t border-line pt-2">
            <dt class="font-bold">Client price</dt>
            <dd class="text-lg font-bold text-brand">{{ formatKes(clientPrice) }}</dd>
          </div>
        </dl>
      </div>

      <div class="mt-5 border-t border-line pt-4">
        <p class="label-caps mb-2">Share link</p>
        <p class="break-all rounded-chip bg-surface-3 p-3 text-xs text-ink-2">
          {{ shareLink ?? 'No share link available yet.' }}
        </p>
        <div class="mt-3 flex flex-wrap gap-2">
          <BaseButton variant="brand" size="sm" :disabled="!shareLink" @click="copyLink">
            Copy link
          </BaseButton>
          <BaseButton v-if="shareMessage" variant="ghost" size="sm" @click="copyMessage">
            Copy message
          </BaseButton>
        </div>
        <p class="mt-3 text-[11px] text-muted">
          The link carries a token, not a credential: accepting still requires the
          client's identity checks, and the token expires with the quote.
        </p>
      </div>

      <p class="mt-4 text-xs text-muted">
        Buyer total {{ formatKes(clientPrice) }}. Acceptance moves the job to
        payment on the buyer's Job Ticket.
      </p>
    </RaisedSurface>
  </div>
</template>
