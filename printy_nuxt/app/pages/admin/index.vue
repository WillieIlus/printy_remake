<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import DashboardSummary from '~/components/shared/DashboardSummary.vue'
import JobTicketCard from '~/components/job-ticket/JobTicketCard.vue'
import StatusBadge from '~/components/shared/StatusBadge.vue'
import SearchBar from '~/components/shared/SearchBar.vue'
import { useJobsStore } from '~/stores/jobs'

definePageMeta({ layout: 'app', role: 'admin' })

const jobs = useJobsStore()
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

const summary = computed(() => [
  { label: 'Open Job Tickets', value: jobs.items.filter((t) => t.status !== 'completed').length, to: '/admin/tickets?f=open' },
  { label: 'In production', value: jobs.items.filter((t) => ['paid', 'in_production', 'finishing', 'quality_check'].includes(t.status)).length, to: '/admin/tickets?f=production' },
  { label: 'Needs admin action', value: jobs.items.filter((t) => t.status === 'disputed').length, tone: 'warning' as const, to: '/admin/tickets?f=attention' },
  { label: 'Completed', value: jobs.items.filter((t) => t.status === 'completed').length, to: '/admin/tickets?f=completed' },
])

onMounted(() => jobs.fetchList())
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Operations desk</h1>
    <p class="mt-1.5 text-sm text-muted">
      Platform records, live Job Tickets and manager response metrics.
    </p>

    <div class="mt-6">
      <DashboardSummary :items="summary" />
    </div>

    <div class="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
      <RaisedSurface class="p-4 sm:p-5">
        <div class="flex items-center justify-between">
          <h2 class="text-base font-bold">Live Job Tickets</h2>
          <NuxtLink to="/admin/tickets" class="text-xs font-bold text-brand hover:underline">View all →</NuxtLink>
        </div>
        <div v-if="jobs.loading" class="mt-4"><BaseSkeleton :lines="6" /></div>
        <BaseErrorState v-else-if="jobs.error" class="mt-4" :message="jobs.error" @retry="jobs.fetchList()" />
        <BaseEmptyState v-else-if="!filtered.length" class="mt-4" title="No tickets" message="No Job Tickets match." />
        <div v-else class="mt-4 space-y-3">
          <div
            v-for="ticket in filtered.slice(0, 6)"
            :key="ticket.id"
            class="neu-raised-sm flex flex-wrap items-center justify-between gap-3 p-3"
          >
            <div class="min-w-0">
              <p class="text-xs font-bold text-brand">{{ ticket.reference }}</p>
              <p class="truncate text-sm font-bold">{{ ticket.title }}</p>
              <p class="truncate text-xs text-muted">
                {{ ticket.buyer?.first_name }} {{ ticket.buyer?.last_name }}
                <template v-if="ticket.manager"> · Manager: {{ ticket.manager.first_name }} {{ ticket.manager.last_name }}</template>
              </p>
            </div>
            <div class="flex items-center gap-2">
              <StatusBadge :status="ticket.status" />
              <BaseButton size="sm" variant="ghost" :to="`/admin/tickets/${ticket.reference}`">
                Open ↗
              </BaseButton>
            </div>
          </div>
        </div>
      </RaisedSurface>

      <div class="space-y-4">
        <RaisedSurface class="p-4">
          <p class="label-caps mb-2">Search</p>
          <SearchBar v-model="query" placeholder="Search Job Tickets, customers…" />
        </RaisedSurface>
        <RaisedSurface class="p-4">
          <p class="label-caps mb-2">Platform</p>
          <ul class="space-y-2 text-xs">
            <li class="flex justify-between items-center"><span class="text-muted">Users</span><NuxtLink to="/admin/users" class="font-bold text-brand">Manage →</NuxtLink></li>
            <li class="flex justify-between items-center"><span class="text-muted">Managers</span><NuxtLink to="/admin/managers" class="font-bold text-brand">Manage →</NuxtLink></li>
            <li class="flex justify-between items-center"><span class="text-muted">Printers</span><NuxtLink to="/admin/printers" class="font-bold text-brand">Manage →</NuxtLink></li>
            <li class="flex justify-between items-center"><span class="text-muted">Disputes</span><NuxtLink to="/admin/disputes" class="font-bold text-brand">Open →</NuxtLink></li>
          </ul>
        </RaisedSurface>
      </div>
    </div>
  </div>
</template>
