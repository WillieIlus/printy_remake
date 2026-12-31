<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import DataTable from '~/components/shared/DataTable.vue'
import Pagination from '~/components/shared/Pagination.vue'
import SearchBar from '~/components/shared/SearchBar.vue'
import StatusBadge from '~/components/shared/StatusBadge.vue'
import { useJobsStore } from '~/stores/jobs'
import { formatRelative } from '~/utils/format'
import type { JobTicket } from '~/types'

definePageMeta({ layout: 'app', role: 'admin' })

const jobs = useJobsStore()
const query = ref('')
const page = ref(1)
const perPage = 15

const columns = [
  { key: 'reference', label: 'Ticket' },
  { key: 'title', label: 'Job' },
  { key: 'buyer', label: 'Customer' },
  { key: 'status', label: 'Status' },
  { key: 'stage', label: 'Stage' },
  { key: 'updated', label: 'Updated' },
  { key: 'actions', label: 'Actions' },
]

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return jobs.items
  return jobs.items.filter((t) =>
    [t.reference, t.title, t.buyer ? `${t.buyer.first_name} ${t.buyer.last_name}` : '']
      .join(' ')
      .toLowerCase()
      .includes(q),
  )
})

const pageItems = computed(() =>
  filtered.value.slice((page.value - 1) * perPage, page.value * perPage),
)

onMounted(() => jobs.fetchList())
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Job Tickets</h1>
    <p class="mt-1.5 text-sm text-muted">Operational oversight across every ticket.</p>

    <RaisedSurface class="mt-6 p-4">
      <SearchBar v-model="query" placeholder="Search Job Tickets…" />
    </RaisedSurface>

    <div class="mt-4">
      <BaseSkeleton v-if="jobs.loading" :lines="8" />
      <BaseErrorState v-else-if="jobs.error" :message="jobs.error" @retry="jobs.fetchList()" />
      <DataTable
        v-else
        :columns="columns"
        :rows="pageItems"
        :row-key="(row: JobTicket) => row.id"
        empty-title="No tickets"
      >
        <template #reference="{ row }"><span class="text-xs font-bold text-brand">{{ row.reference }}</span></template>
        <template #title="{ row }">
          <p class="font-bold text-ink">{{ row.title }}</p>
          <p class="text-[11px] text-muted capitalize">{{ row.current_stage }}</p>
        </template>
        <template #buyer="{ row }">{{ row.buyer?.first_name }} {{ row.buyer?.last_name }}</template>
        <template #status="{ row }"><StatusBadge :status="row.status" /></template>
        <template #stage="{ row }"><span class="capitalize">{{ row.current_stage }}</span></template>
        <template #updated="{ row }">{{ formatRelative(row.updated_at) }}</template>
        <template #actions="{ row }">
          <BaseButton size="sm" variant="ghost" :to="`/admin/tickets/${row.reference}`">Open ↗</BaseButton>
        </template>
      </DataTable>
      <div v-if="filtered.length > perPage" class="mt-4">
        <Pagination v-model:page="page" :total="filtered.length" :page-size="perPage" />
      </div>
    </div>
  </div>
</template>
