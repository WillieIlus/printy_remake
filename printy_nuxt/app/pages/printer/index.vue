<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import DashboardSummary from '~/components/shared/DashboardSummary.vue'
import JobTicketCard from '~/components/job-ticket/JobTicketCard.vue'
import SearchBar from '~/components/shared/SearchBar.vue'
import TicketActionPanel from '~/components/job-ticket/TicketActionPanel.vue'
import TicketStageRail from '~/components/job-ticket/TicketStageRail.vue'
import TicketStagePanel from '~/components/job-ticket/TicketStagePanel.vue'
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
  { label: 'New assignments', hint: 'Not yet accepted', value: jobs.items.filter((t) => t.status === 'assigned').length, to: '/printer/jobs?f=all' },
  { label: 'Needs you', hint: 'Waiting on you', value: jobs.items.filter((t) => t.next_action && t.next_action.actor === 'printer' && t.next_action.key !== 'none' && !t.next_action.disabled).length, to: '/printer/jobs?f=action' },
  { label: 'In production', hint: 'Printing / finishing', value: jobs.items.filter((t) => ['in_production', 'finishing'].includes(t.status)).length, to: '/printer/jobs?f=production' },
  { label: 'Awaiting QC approval', hint: 'Submitted to manager', value: jobs.items.filter((t) => t.status === 'ready').length, to: '/printer/jobs?f=ready' },
  { label: 'Completed', hint: 'Receipt confirmed', value: jobs.items.filter((t) => t.status === 'completed').length, to: '/printer/jobs?f=completed' },
])

/** Screen 15's right-column preview: the first ticket waiting on the shop. */
const previewRef = computed(
  () =>
    jobs.items.find(
      (t) => t.next_action?.actor === 'printer' && t.next_action.key !== 'none' && !t.next_action.disabled,
    )?.reference ?? null,
)
watch(
  previewRef,
  (ref) => {
    if (ref) void jobs.fetchByReference(ref)
  },
  { immediate: true },
)

onMounted(() => jobs.fetchList())
</script>

<template>
  <div>
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Assigned Job Tickets</h1>
        <p class="mt-1.5 text-sm text-muted">
          Only tickets assigned to your shop — the same JT reference your manager
          quoted.
        </p>
      </div>
      <BaseButton to="/printer/shop">My shop</BaseButton>
    </div>

    <div class="mt-6">
      <DashboardSummary :items="summary" />
    </div>

    <div class="mt-6 grid gap-4 lg:grid-cols-[1fr_360px]">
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

      <div class="space-y-4">
        <RaisedSurface class="p-5">
          <div class="flex items-center justify-between gap-3">
            <p class="label-caps mb-0">Selected ticket preview</p>
            <NuxtLink
              v-if="previewRef"
              :to="`/printer/jobs/${previewRef}`"
              class="text-xs font-bold text-brand hover:underline"
            >
              {{ previewRef }} →
            </NuxtLink>
          </div>
          <div v-if="jobs.loadingCurrent && !jobs.current" class="mt-4">
            <BaseSkeleton :lines="3" />
          </div>
          <template v-else-if="previewRef && jobs.current">
            <TicketStageRail :ticket="jobs.current" class="mt-4" />
            <TicketStagePanel :ticket="jobs.current" class="mt-4" />
            <TicketActionPanel :ticket="jobs.current" class="mt-4" />
          </template>
          <p v-else class="mt-3 text-xs text-muted">
            Nothing is waiting on your shop right now — new assignments appear
            here with their next action.
          </p>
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
  </div>
</template>
