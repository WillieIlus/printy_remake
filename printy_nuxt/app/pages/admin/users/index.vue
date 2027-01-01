<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import DataTable from '~/components/shared/DataTable.vue'
import Pagination from '~/components/shared/Pagination.vue'
import SearchBar from '~/components/shared/SearchBar.vue'
import StatusBadge from '~/components/shared/StatusBadge.vue'
import { useAdminStore } from '~/stores/admin'
import { formatDate } from '~/utils/format'
import type { AdminUserRow } from '~/types'

definePageMeta({ layout: 'app', role: 'admin' })

const admin = useAdminStore()
const query = ref('')
const roleFilter = ref('')
const page = ref(1)
const perPage = 15

const columns = [
  { key: 'name', label: 'User' },
  { key: 'role', label: 'Role' },
  { key: 'contact', label: 'Contact' },
  { key: 'verification', label: 'Verification' },
  { key: 'active', label: 'Account' },
  { key: 'joined', label: 'Joined' },
  { key: 'actions', label: 'Actions' },
]

const roleOptions = [
  { value: '', label: 'All roles' },
  { value: 'client', label: 'Buyers' },
  { value: 'partner', label: 'Managers' },
  { value: 'production', label: 'Printers' },
  { value: 'super_admin', label: 'Admins' },
]

function load() {
  admin.fetchUsers({
    search: query.value.trim() || undefined,
    role: roleFilter.value || undefined,
    page: page.value,
    page_size: perPage,
  })
}

onMounted(load)
watch([query, roleFilter], () => {
  page.value = 1
  load()
})
watch(page, load)

const rows = computed(() => admin.users)
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Users</h1>
        <p class="mt-1.5 text-sm text-muted">
          Platform records — read-only. Verification decisions live on the
          manager and printer queues.
        </p>
      </div>
      <p class="text-xs font-bold text-muted">{{ admin.total }} accounts</p>
    </div>

    <RaisedSurface class="mt-6 p-4">
      <div class="grid gap-3 sm:grid-cols-[1fr_auto]">
        <SearchBar v-model="query" placeholder="Search name, email, phone…" />
        <div class="neu-inset-sm flex items-center gap-2 px-3">
          <label class="label-caps whitespace-nowrap" for="role-filter">Role</label>
          <select
            id="role-filter"
            v-model="roleFilter"
            class="bg-transparent py-2 text-xs font-semibold outline-none"
          >
            <option v-for="opt in roleOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
          </select>
        </div>
      </div>
    </RaisedSurface>

    <div class="mt-4">
      <BaseSkeleton v-if="admin.loading" :lines="8" />
      <BaseErrorState v-else-if="admin.error" :message="admin.error" @retry="load" />
      <BaseEmptyState v-else-if="!rows.length" title="No users" message="No accounts match these filters." />
      <DataTable v-else :columns="columns" :rows="rows" :row-key="(row: AdminUserRow) => row.id" empty-title="No users">
        <template #name="{ row }">
          <p class="font-bold text-ink">{{ row.name }}</p>
          <p v-if="row.is_system_account" class="text-[10.5px] font-semibold uppercase tracking-wide text-muted-2">System account</p>
        </template>
        <template #role="{ row }"><BaseBadge tone="neutral">{{ row.role_label || row.role }}</BaseBadge></template>
        <template #contact="{ row }">
          <p class="text-xs">{{ row.email }}</p>
          <p class="text-[11px] text-muted">{{ row.phone || '—' }}</p>
        </template>
        <template #verification="{ row }">
          <StatusBadge v-if="row.verification_status" :status="row.verification_status" />
          <span v-else class="text-xs text-muted">—</span>
        </template>
        <template #active="{ row }">
          <BaseBadge :tone="row.is_active ? 'success' : 'danger'">{{ row.is_active ? 'Active' : 'Inactive' }}</BaseBadge>
        </template>
        <template #joined="{ row }">{{ formatDate(row.date_joined) }}</template>
        <template #actions="{ row }">
          <BaseButton size="sm" variant="ghost" :to="`/admin/users/${row.id}`">Open ↗</BaseButton>
        </template>
      </DataTable>
      <div v-if="admin.total > perPage" class="mt-4">
        <Pagination v-model:page="page" :total="admin.total" :page-size="perPage" />
      </div>
    </div>
  </div>
</template>
