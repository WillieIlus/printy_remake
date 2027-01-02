<script setup lang="ts">
import { computed, onMounted } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import DashboardSummary from '~/components/shared/DashboardSummary.vue'
import JobTicketCard from '~/components/job-ticket/JobTicketCard.vue'
import SearchBar from '~/components/shared/SearchBar.vue'
import FilterBar from '~/components/shared/FilterBar.vue'
import { useJobsStore } from '~/stores/jobs'
import { useAuthStore } from '~/stores/auth'

definePageMeta({ layout: 'app', role: 'buyer' })

const jobs = useJobsStore()
const auth = useAuthStore()

const query = ref('')
const filter = ref('all')

const filters = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'in_production', label: 'In production' },
  { value: 'delivery', label: 'In delivery' },
  { value: 'completed', label: 'Completed' },
]

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return jobs.items.filter((ticket) => {
    if (filter.value === 'open' && ticket.status === 'completed') return false
    if (filter.value === 'completed' && ticket.status !== 'completed') return false
    if (filter.value === 'in_production' && !['paid', 'in_production', 'finishing', 'quality_check'].includes(ticket.status)) return false
    if (filter.value === 'delivery' && !['ready', 'dispatched', 'delivered'].includes(ticket.status)) return false
    if (!q) return true
    return [ticket.reference, ticket.title, ticket.description ?? '']
      .join(' ')
      .toLowerCase()
      .includes(q)
  })
})

onMounted(() => jobs.fetchList())

const summary = computed(() => [
  { label: 'Open tickets', value: jobs.items.filter((t) => t.status !== 'completed').length, to: '/buyer/jobs?f=open' },
  { label: 'In production', value: jobs.items.filter((t) => ['paid', 'in_production', 'finishing', 'quality_check'].includes(t.status)).length, to: '/buyer/jobs?f=in_production' },
  { label: 'In delivery', value: jobs.items.filter((t) => ['ready', 'dispatched', 'delivered'].includes(t.status)).length, to: '/buyer/jobs?f=delivery' },
  { label: 'Completed', value: jobs.items.filter((t) => t.status === 'completed').length, to: '/buyer/jobs?f=completed' },
])
</script>

<template>
  <div>
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Hello, {{ auth.fullName || 'there' }}</h1>
        <p class="mt-1.5 text-sm text-muted">
          Follow every print job on one Job Ticket.
        </p>
      </div>
      <BaseButton variant="brand" to="/calculator">New print request</BaseButton>
    </div>

    <div class="mt-6">
      <DashboardSummary :items="summary" />
    </div>

    <div class="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
      <RaisedSurface class="p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-base font-bold">My Job Tickets</h2>
          <NuxtLink to="/buyer/jobs" class="text-xs font-bold text-brand hover:underline">
            View all →
          </NuxtLink>
        </div>

        <div v-if="jobs.loading" class="mt-4"><BaseSkeleton :lines="5" /></div>
        <BaseErrorState
          v-else-if="jobs.error"
          class="mt-4"
          :message="jobs.error"
          @retry="jobs.fetchList()"
        />
        <BaseEmptyState
          v-else-if="!jobs.items.length"
          class="mt-4"
          title="No Job Tickets yet"
          message="Start with the instant price calculator and your first ticket appears here."
        >
          <BaseButton variant="brand" size="sm" to="/calculator">Open the calculator</BaseButton>
        </BaseEmptyState>
        <div v-else class="mt-4 grid gap-3 sm:grid-cols-2">
          <JobTicketCard
            v-for="ticket in jobs.items.slice(0, 4)"
            :key="ticket.reference"
            :ticket="ticket"
            :to="`/buyer/jobs/${ticket.reference}`"
          />
        </div>
      </RaisedSurface>

      <div class="space-y-4">
        <RaisedSurface class="p-4">
          <p class="label-caps mb-2">Search</p>
          <SearchBar v-model="query" placeholder="Search tickets…" />
          <div class="mt-3">
            <FilterBar :filters="filters" :active="filter" @select="filter = $event" />
          </div>
        </RaisedSurface>
        <RaisedSurface class="p-4">
          <p class="label-caps mb-2">Need help?</p>
          <p class="text-xs text-ink-2">
            Your manager answers on the ticket itself. Open a ticket and write a
            message — there is no separate chat.
          </p>
        </RaisedSurface>
      </div>
    </div>
  </div>
</template>
