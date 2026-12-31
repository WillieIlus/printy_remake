<script setup lang="ts">
import { onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import { useAdminStore } from '~/stores/admin'
import { useToastStore } from '~/stores/toast'
import { formatDateTime, formatKes } from '~/utils/format'
import type { AdminDisputeRow } from '~/types'

definePageMeta({ layout: 'app', role: 'admin' })

const admin = useAdminStore()
const toast = useToastStore()
const resolving = ref<AdminDisputeRow | null>(null)
const resolution = ref<'release' | 'dismiss' | 'refund'>('release')
const reason = ref('')

onMounted(() => admin.fetchDisputes())

function openResolve(dispute: AdminDisputeRow) {
  resolving.value = dispute
  resolution.value = 'release'
  reason.value = ''
}

async function submitResolve() {
  if (!resolving.value) return
  try {
    await admin.resolveDispute(resolving.value.job_id, resolution.value, reason.value)
    toast.success('Dispute resolved')
    resolving.value = null
    await admin.fetchDisputes()
  } catch (err) {
    toast.error('Could not resolve', (err as Error).message)
  }
}

const resolutionOptions = [
  { value: 'release' as const, label: 'Release payout', hint: 'Release the held payout and complete the job.' },
  { value: 'refund' as const, label: 'Record refund', hint: 'Refund the buyer through ops before resolving.' },
  { value: 'dismiss' as const, label: 'Dismiss', hint: 'Close the dispute without moving money.' },
]
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Disputes</h1>
    <p class="mt-1.5 text-sm text-muted">
      A dispute pauses QC and holds payouts. Resolving it is audited.
    </p>

    <div class="mt-6">
      <BaseSkeleton v-if="admin.loading" :lines="5" />
      <BaseErrorState v-else-if="admin.error" :message="admin.error" @retry="admin.fetchDisputes()" />
      <BaseEmptyState v-else-if="!admin.disputes.length" title="No disputes" message="Open disputes appear here." />
      <div v-else class="space-y-3">
        <RaisedSurface v-for="dispute in admin.disputes" :key="dispute.job_id" class="p-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-xs font-bold text-brand">{{ dispute.code }}</p>
              <p class="text-sm font-bold">{{ dispute.title }}</p>
              <p class="text-xs text-muted">
                {{ dispute.client }}<template v-if="dispute.manager"> · Manager {{ dispute.manager }}</template>
                <template v-if="dispute.shop"> · Shop {{ dispute.shop }}</template>
              </p>
              <p v-if="dispute.reason" class="mt-1 max-w-xl text-xs text-ink-2">“{{ dispute.reason }}”</p>
              <p v-if="dispute.disputed_at" class="mt-1 text-[11px] text-muted">
                Opened {{ formatDateTime(dispute.disputed_at) }}
              </p>
            </div>
            <div class="flex items-center gap-2">
              <BaseBadge :tone="dispute.payout_hold ? 'warning' : 'neutral'">
                {{ dispute.payout_hold ? 'Payout held' : 'No hold' }}
              </BaseBadge>
              <BaseButton size="sm" variant="brand" @click="openResolve(dispute)">Resolve</BaseButton>
            </div>
          </div>

          <InsetSurface v-if="resolving?.job_id === dispute.job_id" class="mt-3 p-4">
            <p class="label-caps mb-3">Resolution (audited)</p>
            <div class="space-y-2">
              <button
                v-for="option in resolutionOptions"
                :key="option.value"
                type="button"
                class="neu-inset-sm flex w-full items-start justify-between gap-3 p-3 text-left"
                @click="resolution = option.value"
              >
                <span>
                  <span class="block text-xs font-bold" :class="resolution === option.value ? 'text-brand' : 'text-ink'">
                    {{ option.label }}
                  </span>
                  <span class="mt-0.5 block text-[11px] text-muted">{{ option.hint }}</span>
                </span>
                <span class="mt-0.5 text-sm" :class="resolution === option.value ? 'text-brand' : 'text-muted-2'">
                  {{ resolution === option.value ? '●' : '○' }}
                </span>
              </button>
            </div>
            <label class="mt-3 block text-xs font-semibold text-muted">
              Resolution reason <template v-if="resolution !== 'dismiss'">(required)</template>
              <textarea
                v-model="reason"
                rows="2"
                class="neu-inset-sm mt-1 w-full resize-none px-3 py-2 text-sm text-ink outline-none"
                placeholder="Recorded against the audit log"
              />
            </label>
            <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p v-if="dispute.amounts && dispute.amounts.client_total" class="text-xs text-muted">
                Client paid {{ formatKes(Number(dispute.amounts.client_total)) }}
              </p>
              <span v-else />
              <div class="flex gap-2">
                <BaseButton size="sm" variant="ghost" @click="resolving = null">Cancel</BaseButton>
                <BaseButton size="sm" variant="brand" :loading="admin.saving" @click="submitResolve">
                  Resolve dispute
                </BaseButton>
              </div>
            </div>
          </InsetSurface>
        </RaisedSurface>
      </div>
    </div>
  </div>
</template>
