<script setup lang="ts">
import { onMounted } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import JobTicketCard from '~/components/job-ticket/JobTicketCard.vue'
import Pagination from '~/components/shared/Pagination.vue'
import { useJobsStore } from '~/stores/jobs'
import { ref } from 'vue'

definePageMeta({ layout: 'app', role: 'printer' })

const jobs = useJobsStore()
const page = ref(1)
const perPage = 12

onMounted(() => jobs.fetchList())
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Assigned Job Tickets</h1>
    <p class="mt-1.5 text-sm text-muted">Every job dispatched to your shop.</p>

    <div class="mt-6">
      <BaseSkeleton v-if="jobs.loading" :lines="6" />
      <BaseErrorState v-else-if="jobs.error" :message="jobs.error" @retry="jobs.fetchList()" />
      <BaseEmptyState v-else-if="!jobs.items.length" title="Nothing assigned" message="Assigned jobs appear here." />
      <div v-else class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <JobTicketCard
          v-for="ticket in jobs.items.slice((page - 1) * perPage, page * perPage)"
          :key="ticket.id"
          :ticket="ticket"
          :to="`/printer/jobs/${ticket.reference}`"
        />
      </div>
      <div v-if="jobs.items.length > perPage" class="mt-4">
        <Pagination v-model:page="page" :total="jobs.items.length" :page-size="perPage" />
      </div>
    </div>
  </div>
</template>
