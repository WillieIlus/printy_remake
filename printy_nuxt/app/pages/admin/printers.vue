<script setup lang="ts">
import { onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import ConfirmationDialog from '~/components/shared/ConfirmationDialog.vue'
import { useAdminStore } from '~/stores/admin'
import { useToastStore } from '~/stores/toast'
import type { AdminShopRow } from '~/types'

definePageMeta({ layout: 'app', role: 'admin' })

const admin = useAdminStore()
const toast = useToastStore()
const pending = ref<{ row: AdminShopRow; decision: 'approve' | 'reject' } | null>(null)

onMounted(() => admin.fetchShopVerifications('pending'))

async function decide(reason: string) {
  if (!pending.value) return
  try {
    await admin.decideShopVerification(pending.value.row.id, pending.value.decision, reason)
    toast.success(pending.value.decision === 'approve' ? 'Shop verified' : 'Verification declined')
    pending.value = null
    await admin.fetchShopVerifications('pending')
  } catch (err) {
    toast.error('Decision failed', (err as Error).message)
  }
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Printers</h1>
    <p class="mt-1.5 text-sm text-muted">
      Print shop verification and rate-card readiness. A shop is only verified
      once its rate card is confirmed and public.
    </p>

    <div class="mt-6">
      <BaseSkeleton v-if="admin.loading" :lines="6" />
      <BaseErrorState v-else-if="admin.error" :message="admin.error" @retry="admin.fetchShopVerifications('pending')" />
      <BaseEmptyState v-else-if="!admin.shopRows.length" title="No pending shops" message="New shop applications appear here." />
      <div v-else class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <RaisedSurface v-for="row in admin.shopRows" :key="row.id" class="p-4">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="text-sm font-bold">{{ row.name }}</p>
              <p class="truncate text-xs text-muted">{{ row.owner_email }}</p>
            </div>
            <BaseBadge :tone="row.status === 'verified' ? 'success' : row.status === 'rejected' ? 'danger' : 'warning'">
              {{ row.status }}
            </BaseBadge>
          </div>
          <p class="mt-2 text-[11px] text-muted">{{ row.city || 'Nairobi' }}</p>
          <p v-if="row.missing_steps.length" class="mt-1 text-[11px] font-semibold text-warning">
            Missing: {{ row.missing_steps.join(', ') }}
          </p>
          <div class="mt-3 flex gap-2">
            <BaseButton size="sm" variant="brand" @click="pending = { row, decision: 'approve' }">
              Verify
            </BaseButton>
            <BaseButton size="sm" variant="ghost" @click="pending = { row, decision: 'reject' }">
              Decline
            </BaseButton>
          </div>
        </RaisedSurface>
      </div>
    </div>

    <ConfirmationDialog
      :open="pending !== null"
      :title="`${pending?.decision === 'approve' ? 'Verify' : 'Decline'} ${pending?.row.name ?? ''}?`"
      message="The decision is audited. A declined shop can complete its rate card and reapply."
      :confirm-label="pending?.decision === 'approve' ? 'Verify shop' : 'Decline'"
      require-reason
      reason-label="Review note (audited)"
      :loading="admin.saving"
      @cancel="pending = null"
      @confirm="decide"
    />
  </div>
</template>
