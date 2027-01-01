<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import DashboardSummary from '~/components/shared/DashboardSummary.vue'
import JobTicketCard from '~/components/job-ticket/JobTicketCard.vue'
import SearchBar from '~/components/shared/SearchBar.vue'
import { useJobsStore } from '~/stores/jobs'

definePageMeta({ layout: 'app', role: 'printer' })

const jobs = useJobsStore()
const query = ref('')

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return jobs.items
  return jobs.items.filter((t) =>
    [t.reference, t.title].join(' ').toLowerCase().includes(q),
  )
})

const summary = computed(() => [
  { label: 'Assigned jobs', value: jobs.items.length, to: '/printer/jobs?f=all' },
  { label: 'Needs you', value: jobs.items.filter((t) => t.next_action && t.next_action.actor === 'printer' && t.next_action.key !== 'none').length, to: '/printer/jobs?f=action' },
  { label: 'In production', value: jobs.items.filter((t) => ['in_production', 'finishing'].includes(t.status)).length, to: '/printer/jobs?f=production' },
  { label: 'Ready to dispatch', value: jobs.items.filter((t) => t.status === 'ready').length, to: '/printer/jobs?f=ready' },
])

onMounted(() => jobs.fetchList())
</script>

<template>
  <div>
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Production queue</h1>
        <p class="mt-1.5 text-sm text-muted">
          Jobs assigned to your shop, each with one next action.
        </p>
      </div>
      <BaseButton to="/printer/shop">My shop</BaseButton>
    </div>

    <div class="mt-6">
      <DashboardSummary :items="summary" />
    </div>

    <div class="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
      <RaisedSurface class="p-4 sm:p-5">
        <div class="flex items-center justify-between">
          <h2 class="text-base font-bold">Assigned Job Tickets</h2>
          <NuxtLink to="/printer/jobs" class="text-xs font-bold text-brand hover:underline">View all →</NuxtLink>
        </div>
        <div v-if="jobs.loading" class="mt-4"><BaseSkeleton :lines="5" /></div>
        <BaseErrorState v-else-if="jobs.error" class="mt-4" :message="jobs.error" @retry="jobs.fetchList()" />
        <BaseEmptyState
          v-else-if="!filtered.length"
          class="mt-4"
          title="No jobs assigned"
          message="Jobs appear here after a manager dispatches them to your shop."
        />
        <div v-else class="mt-4 grid gap-3 sm:grid-cols-2">
          <JobTicketCard
            v-for="ticket in filtered.slice(0, 6)"
            :key="ticket.id"
            :ticket="ticket"
            :to="`/printer/jobs/${ticket.reference}`"
          />
        </div>
      </RaisedSurface>

      <RaisedSurface class="p-4">
        <p class="label-caps mb-2">Search</p>
        <SearchBar v-model="query" placeholder="Search assigned tickets…" />
        <p class="mt-3 text-[11px] text-muted">
          You see the production spec and approved artwork. Manager markup and
          Printy fees are never shown to you.
        </p>
      </RaisedSurface>
    </div>
  </div>
</template>
