<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import JobTicketCard from '~/components/job-ticket/JobTicketCard.vue'
import SearchBar from '~/components/shared/SearchBar.vue'
import FilterBar from '~/components/shared/FilterBar.vue'
import Pagination from '~/components/shared/Pagination.vue'
import { useJobsStore } from '~/stores/jobs'
import { useRoute } from 'vue-router'

definePageMeta({ layout: 'app', role: 'admin' })

// Admin platform-wide ticket list — the target of the dashboard's summary
// cards (Open / In production / Needs admin action / Completed).
const jobs = useJobsStore()
const route = useRoute()
const query = ref('')
const page = ref(1)
const perPage = 12

const FILTER_VALUES = ['all', 'open', 'production', 'attention', 'completed']
function filterFromRoute(): string {
  const raw = String(route.query.f ?? '')
  return FILTER_VALUES.includes(raw) ? raw : 'all'
}
const filter = ref(filterFromRoute())
watch(
  () => route.query.f,
  () => {
    filter.value = filterFromRoute()
    page.value = 1
  },
)

const filters = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'production', label: 'In production' },
  { value: 'attention', label: 'Needs admin action' },
  { value: 'completed', label: 'Completed' },
]

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return jobs.items.filter((ticket) => {
    if (filter.value === 'open' && ticket.status === 'completed') return false
    if (filter.value === 'production' && !['paid', 'in_production', 'finishing', 'quality_check'].includes(ticket.status)) return false
    if (filter.value === 'attention' && ticket.status !== 'disputed') return false
    if (filter.value === 'completed' && ticket.status !== 'completed') return false
    if (!q) return true
    return [ticket.reference, ticket.title].join(' ').toLowerCase().includes(q)
  })
})

const pageItems = computed(() =>
  filtered.value.slice((page.value - 1) * perPage, page.value * perPage),
)

watch([query, filter], () => {
  page.value = 1
})

onMounted(() => jobs.fetchList())
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Platform Job Tickets</h1>
    <p class="mt-1.5 text-sm text-muted">Every Job Ticket on Printy, across all roles.</p>

    <RaisedSurface class="mt-6 p-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="w-full sm:w-72">
          <SearchBar v-model="query" placeholder="Search by reference or product…" />
        </div>
        <FilterBar :filters="filters" :active="filter" @select="filter = $event" />
      </div>
    </RaisedSurface>

    <div class="mt-4">
      <BaseSkeleton v-if="jobs.loading" :lines="6" />
      <BaseErrorState
        v-else-if="jobs.error"
        :message="jobs.error"
        @retry="jobs.fetchList()"
      />
      <BaseEmptyState
        v-else-if="!filtered.length"
        title="No tickets match"
        message="Try a different search or filter."
      />

      <div v-else class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <JobTicketCard
          v-for="ticket in pageItems"
          :key="ticket.id"
          :ticket="ticket"
          :to="`/admin/tickets/${ticket.reference}`"
        />
      </div>
      <div v-if="filtered.length > perPage" class="mt-4">
        <Pagination v-model:page="page" :total="filtered.length" :page-size="perPage" />
      </div>
    </div>
  </div>
</template>
