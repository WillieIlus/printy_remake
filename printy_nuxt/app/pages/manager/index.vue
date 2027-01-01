<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import DashboardSummary from '~/components/shared/DashboardSummary.vue'
import TicketActionPanel from '~/components/job-ticket/TicketActionPanel.vue'
import JobTicketCard from '~/components/job-ticket/JobTicketCard.vue'
import StatusBadge from '~/components/shared/StatusBadge.vue'
import SearchBar from '~/components/shared/SearchBar.vue'
import { useJobsStore } from '~/stores/jobs'
import { formatDuration } from '~/utils/format'
import { useAuthStore } from '~/stores/auth'

definePageMeta({ layout: 'app', role: 'manager' })

const jobs = useJobsStore()

/** Quote-stage tickets open the pricing page (they have no production job yet). */
function ticketTo(ticket: { current_stage: string; reference: string }): string {
  if (ticket.current_stage === 'quote' && ticket.reference) {
    return `/manager/pricing/${ticket.reference}`
  }
  return `/manager/jobs/${ticket.reference}`
}
const auth = useAuthStore()
const query = ref('')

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

// Stat cards per the design (screen 10): label, count, hint, strip colour,
// and each card opens its filtered list.
const summary = computed(() => [
  { label: 'Needs you', value: jobs.items.filter((t) => t.next_action?.actor === 'manager' && t.next_action.key !== 'none').length, hint: 'Waiting on you', strip: 'brand' as const, to: '/manager/jobs?f=action' },
  { label: 'New job tickets', value: jobs.items.filter((t) => t.current_stage === 'quote').length, hint: 'Newly received', strip: 'brand' as const, to: '/manager/jobs?f=quote' },
  { label: 'In production', value: jobs.items.filter((t) => ['assigned', 'paid', 'in_production', 'finishing', 'quality_check'].includes(t.status)).length, hint: 'With assigned shops', strip: 'brand' as const, to: '/manager/jobs?f=production' },
  { label: 'Ready for dispatch', value: jobs.items.filter((t) => t.status === 'ready').length, hint: 'QC approved', strip: 'success' as const, to: '/manager/jobs?f=delivery' },
  { label: 'Completed', value: jobs.items.filter((t) => t.status === 'completed').length, hint: 'Receipt confirmed', strip: 'ink' as const, to: '/manager/jobs?f=completed' },
])

// Real response metrics (GET /manager-response-stats/) — never invented.
type ResponseStats = {
  median_response_time_seconds: number | null
  responded_count: number
  resolved_count: number
}
const responseStats = ref<ResponseStats | null>(null)
const api2 = useApi()
onMounted(async () => {
  try {
    responseStats.value = await api2.get<ResponseStats>('manager-response-stats/', { silent: true })
  } catch {
    responseStats.value = null
  }
})

/** The design's right-column preview: the first ticket waiting on you. */
const previewRef = computed(
  () =>
    jobs.items.find(
      (t) => t.next_action?.actor === 'manager' && t.next_action.key !== 'none' && !t.next_action.disabled,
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
        <h1 class="text-2xl font-bold tracking-tight">
          Work queue
        </h1>
        <p class="mt-1.5 text-sm text-muted">
          Buyer requests, quotes to send and jobs to run.
        </p>
      </div>
      <BaseButton variant="brand" to="/manager/jobs">All Job Tickets</BaseButton>
    </div>

    <div class="mt-6">
      <DashboardSummary :items="summary" />
    </div>

    <div class="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
      <RaisedSurface class="p-4 sm:p-5">
        <div class="flex items-center justify-between">
          <h2 class="text-base font-bold">Needs your action</h2>
          <span class="text-xs font-semibold text-muted">{{ filtered.length }} tickets</span>
        </div>

        <div v-if="jobs.loading" class="mt-4"><BaseSkeleton :lines="5" /></div>
        <BaseErrorState v-else-if="jobs.error" class="mt-4" :message="jobs.error" @retry="jobs.fetchList()" />
        <BaseEmptyState
          v-else-if="!filtered.length"
          class="mt-4"
          title="Nothing waiting on you"
          message="New buyer requests land here."
        />
        <div v-else class="mt-4 grid gap-3 sm:grid-cols-2">
          <JobTicketCard
            v-for="ticket in filtered.slice(0, 6)"
            :key="ticket.id"
            :ticket="ticket"
            :to="ticketTo(ticket)"
          />
        </div>
      </RaisedSurface>

      <div class="space-y-4">
        <RaisedSurface class="p-5">
          <div class="flex items-center justify-between gap-3">
            <p class="label-caps mb-0">Selected ticket preview</p>
            <NuxtLink
              v-if="previewRef"
              :to="ticketTo(jobs.current ?? { current_stage: 'quote', reference: previewRef })"
              class="text-xs font-bold text-brand hover:underline"
            >
              {{ previewRef }} →
            </NuxtLink>
          </div>
          <div v-if="jobs.loadingCurrent && !jobs.current" class="mt-4">
            <BaseSkeleton :lines="3" />
          </div>
          <TicketActionPanel v-else-if="previewRef" class="mt-4" />
          <p v-else class="mt-3 text-xs text-muted">
            Nothing needs you right now — new buyer requests appear here with their
            next action and a one-click button.
          </p>
        </RaisedSurface>

        <RaisedSurface class="p-4">
          <p class="label-caps mb-2">Search</p>
          <SearchBar v-model="query" placeholder="Search tickets, customers…" />
        </RaisedSurface>
        <RaisedSurface class="p-4">
          <p class="label-caps mb-2">Response metrics</p>
          <dl class="space-y-2 text-xs">
            <div class="flex justify-between">
              <dt class="text-muted">Median first response</dt>
              <dd class="font-bold">
                {{ responseStats?.median_response_time_seconds ? formatDuration(responseStats.median_response_time_seconds / 60) : '—' }}
              </dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-muted">Quotes responded</dt>
              <dd class="font-bold">{{ responseStats?.responded_count ?? '—' }}</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-muted">Jobs completed</dt>
              <dd class="font-bold">{{ jobs.items.filter((t) => t.status === 'completed').length }}</dd>
            </div>
          </dl>
          <p class="mt-3 text-[11px] text-muted">
            Metrics are computed by Printy and are indicative only.
          </p>
        </RaisedSurface>
      </div>
    </div>
  </div>
</template>
