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
import { formatDateTime } from '~/utils/format'
import type { AdminManagerRow } from '~/types'

definePageMeta({ layout: 'app', role: 'admin' })

const admin = useAdminStore()
const toast = useToastStore()
const pending = ref<{ row: AdminManagerRow; decision: 'approve' | 'reject' } | null>(null)

onMounted(() => admin.fetchManagerVerifications('pending'))

async function decide(reason: string) {
  if (!pending.value) return
  try {
    await admin.decideManagerVerification(pending.value.row.user_id, pending.value.decision, reason)
    toast.success(pending.value.decision === 'approve' ? 'Manager verified' : 'Verification declined')
    pending.value = null
    await admin.fetchManagerVerifications('pending')
  } catch (err) {
    toast.error('Decision failed', (err as Error).message)
  }
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Managers</h1>
    <p class="mt-1.5 text-sm text-muted">
      Verification review. A manager can only quote once Printy verifies them.
    </p>

    <div class="mt-6">
      <BaseSkeleton v-if="admin.loading" :lines="6" />
      <BaseErrorState v-else-if="admin.error" :message="admin.error" @retry="admin.fetchManagerVerifications('pending')" />
      <BaseEmptyState
        v-else-if="!admin.managerRows.length"
        title="No pending managers"
        message="New manager applications appear here."
      />
      <div v-else class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <RaisedSurface v-for="row in admin.managerRows" :key="row.id" class="p-4">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="text-sm font-bold">{{ row.name }}</p>
              <p class="truncate text-xs text-muted">{{ row.email }}</p>
            </div>
            <BaseBadge :tone="row.status === 'verified' ? 'success' : row.status === 'rejected' ? 'danger' : 'warning'">
              {{ row.status }}
            </BaseBadge>
          </div>
          <p class="mt-2 text-[11px] text-muted">
            {{ row.speciality || 'General printing' }}<template v-if="row.city"> · {{ row.city }}</template>
          </p>
          <p v-if="row.manager_verified_at" class="text-[11px] text-muted">
            Verified {{ formatDateTime(row.manager_verified_at) }}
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
      message="The decision is audited. A declined manager can reapply."
      :confirm-label="pending?.decision === 'approve' ? 'Verify manager' : 'Decline'"
      require-reason
      reason-label="Review note (audited)"
      :loading="admin.saving"
      @cancel="pending = null"
      @confirm="decide"
    />
  </div>
</template>
