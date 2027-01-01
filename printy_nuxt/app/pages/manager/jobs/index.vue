<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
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

definePageMeta({ layout: 'app', role: 'manager' })

const jobs = useJobsStore()

/** Quote-stage tickets open the pricing page (they have no production job yet). */
function ticketTo(ticket: { current_stage: string; reference: string }): string {
  if (ticket.current_stage === 'quote' && ticket.reference) {
    return `/manager/pricing/${ticket.reference}`
  }
  return `/manager/jobs/${ticket.reference}`
}
const route = useRoute()
const query = ref('')
const page = ref(1)
const perPage = 12

// Dashboard summary cards deep-link here with ?f=<filter>.
const FILTER_VALUES = ['all', 'open', 'action', 'awaiting_buyer', 'awaiting_printer', 'quote', 'production', 'delivery', 'completed']
function filterFromRoute(): string {
  const raw = String(route.query.f ?? '')
  if (raw === 'open') return 'all' // "Open Job Tickets" card shows everything open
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

// Chip labels per the design (screen 10).
const stageFilters = [
  { label: 'All stages', value: 'stage_all' },
  { label: 'Quote', value: 'stage_quote' },
  { label: 'Payment', value: 'stage_payment' },
  { label: 'Artwork', value: 'stage_artwork' },
  { label: 'Production', value: 'stage_production' },
  { label: 'Delivery', value: 'stage_delivery' },
]
const stageFilter = ref('stage_all')

const filters = [
  { value: 'all', label: 'All' },
  { value: 'action', label: 'Needs my action' },
  { value: 'awaiting_buyer', label: 'Awaiting buyer' },
  { value: 'awaiting_printer', label: 'Awaiting printer' },
  { value: 'quote', label: 'In quote' },
  { value: 'production', label: 'In production' },
  { value: 'delivery', label: 'Delivery' },
  { value: 'completed', label: 'Completed' },
]

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return jobs.items.filter((t) => {
    if (stageFilter.value !== 'stage_all' && t.current_stage !== stageFilter.value.replace('stage_', '')) return false
    if (filter.value === 'action' && !(t.next_action?.actor === 'manager' && t.next_action.key !== 'none' && !t.next_action.disabled)) return false
    if (filter.value === 'awaiting_buyer' && !(t.next_action && t.next_action.actor === 'buyer' && t.next_action.key !== 'none')) return false
    if (filter.value === 'awaiting_printer' && !(t.next_action && t.next_action.actor === 'printer' && t.next_action.key !== 'none')) return false
    if (filter.value === 'quote' && t.current_stage !== 'quote') return false
    if (filter.value === 'production' && t.current_stage !== 'production') return false
    if (filter.value === 'delivery' && t.current_stage !== 'delivery') return false
    if (filter.value === 'completed' && t.status !== 'completed') return false
    if (!q) return true
    return [t.reference, t.title].join(' ').toLowerCase().includes(q)
  })
})

const pageItems = computed(() => filtered.value.slice((page.value - 1) * perPage, page.value * perPage))
watch([query, filter, stageFilter], () => (page.value = 1))
onMounted(() => jobs.fetchList())
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Managed Job Tickets</h1>
    <p class="mt-1.5 text-sm text-muted">
      Every job you run, from the first request to handover.
    </p>

    <RaisedSurface class="mt-6 p-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="w-full sm:w-80"><SearchBar v-model="query" placeholder="Search tickets…" /></div>
        <FilterBar :filters="filters" :active="filter" @select="filter = $event" />
      </div>
      <!-- Screen 13: all five stages in one list — filter by stage or responsibility -->
      <div class="mt-3 border-t border-line pt-3">
        <FilterBar :filters="stageFilters" :active="stageFilter" @select="stageFilter = $event" />
      </div>
    </RaisedSurface>

    <div class="mt-4">
      <BaseSkeleton v-if="jobs.loading" :lines="6" />
      <BaseErrorState v-else-if="jobs.error" :message="jobs.error" @retry="jobs.fetchList()" />
      <BaseEmptyState v-else-if="!filtered.length" title="No tickets match" message="Try a different filter." />
      <div v-else class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <JobTicketCard
          v-for="ticket in pageItems"
          :key="ticket.id"
          :ticket="ticket"
          :to="ticketTo(ticket)"
        />
      </div>
      <div v-if="filtered.length > perPage" class="mt-4">
        <Pagination v-model:page="page" :total="filtered.length" :page-size="perPage" />
      </div>
    </div>
  </div>
</template>
