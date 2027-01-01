<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import JobTicketCard from '~/components/job-ticket/JobTicketCard.vue'
import Pagination from '~/components/shared/Pagination.vue'
import FilterBar from '~/components/shared/FilterBar.vue'
import { useJobsStore } from '~/stores/jobs'
import { useRoute } from 'vue-router'

definePageMeta({ layout: 'app', role: 'printer' })

const jobs = useJobsStore()
const route = useRoute()
const page = ref(1)
const perPage = 12

// Dashboard summary cards deep-link here with ?f=<filter>.
const FILTER_VALUES = ['all', 'action', 'production', 'ready', 'completed']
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
  { value: 'action', label: 'Needs me' },
  { value: 'production', label: 'In production' },
  { value: 'ready', label: 'Ready to dispatch' },
  { value: 'completed', label: 'Completed' },
]

const filtered = computed(() =>
  jobs.items.filter((t) => {
    if (filter.value === 'action' && !(t.next_action?.actor === 'printer' && t.next_action.key !== 'none')) return false
    if (filter.value === 'production' && !['in_production', 'finishing'].includes(t.status)) return false
    if (filter.value === 'ready' && t.status !== 'ready') return false
    if (filter.value === 'completed' && t.status !== 'completed') return false
    return true
  }),
)

onMounted(() => jobs.fetchList())
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Assigned Job Tickets</h1>
    <p class="mt-1.5 text-sm text-muted">Every job dispatched to your shop.</p>

    <RaisedSurface class="mt-6 p-4">
      <FilterBar :filters="filters" :active="filter" @select="filter = $event" />
    </RaisedSurface>

    <div class="mt-4">
      <BaseSkeleton v-if="jobs.loading" :lines="6" />
      <BaseErrorState v-else-if="jobs.error" :message="jobs.error" @retry="jobs.fetchList()" />
      <BaseEmptyState
        v-else-if="!filtered.length"
        title="Nothing here"
        :message="filter === 'all' ? 'Assigned jobs appear here.' : 'No tickets match this filter right now.'"
      />
      <div v-else class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <JobTicketCard
          v-for="ticket in filtered.slice((page - 1) * perPage, page * perPage)"
          :key="ticket.id"
          :ticket="ticket"
          :to="`/printer/jobs/${ticket.reference}`"
        />
      </div>
      <div v-if="filtered.length > perPage" class="mt-4">
        <Pagination v-model:page="page" :total="filtered.length" :page-size="perPage" />
      </div>
    </div>
  </div>
</template>
